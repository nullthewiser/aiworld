using Aiworld.Platform;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Grpc.Core;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Nakama.Protobuf;
using NakamaApi = Nakama.Protobuf.Nakama;

namespace Aiworld.Gateway;

/// <summary>The browser-facing routes under /bff.</summary>
static partial class Endpoints
{
    public static void MapBff(this WebApplication app, GatewayOptions options)
    {
        app.MapGet("/bff/login", () => Results.Challenge(new AuthenticationProperties { RedirectUri = "/" }, [OpenIdConnectDefaults.AuthenticationScheme]));
        app.MapGet("/bff/user", (HttpContext http) => Results.Json(new { signedIn = http.User.Identity!.IsAuthenticated, name = http.User.Identity.Name, staffHere = AdminPortal.StaffHere(options, http.Request) }));
        app.MapPost("/bff/logout", LogoutAsync);
        app.MapPost("/bff/rpc/{id}", (string id, HttpContext http, NakamaApi.NakamaClient nakama, Sessions sessions) => RpcAsync(id, http, new Upstream(nakama, sessions, options.Required("Nakama:ServerKey"))))
            .RequireAuthorization(p => p.AddAuthenticationSchemes(CookieAuthenticationDefaults.AuthenticationScheme).RequireAuthenticatedUser())
            .RequireRateLimiting("player");
        // Scripts send the token they got with an API key. The game server checks it with the identity service.
        app.MapPost("/api/rpc/{id}", (string id, HttpContext http, NakamaApi.NakamaClient nakama, Sessions sessions) => ScriptAsync(id, http, new Upstream(nakama, sessions, options.Required("Nakama:ServerKey"))))
            .RequireRateLimiting("script");
        app.MapKeys();
    }

    private static Task<IResult> ScriptAsync(string id, HttpContext http, Upstream upstream)
    {
        var header = http.Request.Headers.Authorization.ToString();
        return header.StartsWith("Bearer ", StringComparison.Ordinal)
            ? ForwardAsync(id, header["Bearer ".Length..], http, upstream)
            : Task.FromResult(Results.StatusCode(401));
    }

    // A custom header cannot be sent cross-site without CORS, which is not enabled.
    private static bool FromOurPage(HttpContext http) => http.Request.Headers["X-CSRF"] == "1";

    [GeneratedRegex("^[a-z_]{1,40}$")]
    private static partial Regex RpcName();

    private static async Task<IResult> LogoutAsync(HttpContext http, Sessions sessions)
    {
        if (!FromOurPage(http)) return Results.StatusCode(403);
        if (await http.GetTokenAsync("access_token") is { } token) sessions.Forget(token);
        await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return Results.NoContent();
    }

    /// <summary>Calls a Nakama function as the signed-in player: REST from the browser, gRPC inside.</summary>
    private static async Task<IResult> RpcAsync(string id, HttpContext http, Upstream upstream)
    {
        if (!FromOurPage(http)) return Results.StatusCode(403);
        return await ForwardAsync(id, await http.GetTokenAsync("access_token") ?? "", http, upstream);
    }

    private static async Task<IResult> ForwardAsync(string id, string accessToken, HttpContext http, Upstream upstream)
    {
        if (!RpcName().IsMatch(id)) return Results.NotFound();
        using var reader = new StreamReader(http.Request.Body);
        var body = await reader.ReadToEndAsync();
        var (code, reply) = await CallAsync(new Rpc { Id = id, Payload = body }, accessToken, http, upstream);
        var status = HttpStatus(code);
        // Only count names Nakama knows, so a caller cannot invent endless series.
        AppMetrics.Actions.Add(1, new("action", status == 404 ? "unknown" : id), new("status", status));
        return Results.Content(reply, "application/json", Encoding.UTF8, status);
    }

    private sealed record Upstream(NakamaApi.NakamaClient Nakama, Sessions Sessions, string ServerKey);

    private static async Task<(StatusCode, string)> CallAsync(Rpc rpc, string accessToken, HttpContext http, Upstream upstream)
    {
        var deadline = DateTime.UtcNow.AddSeconds(15);
        try
        {
            var session = await upstream.Sessions.TokenAsync(accessToken, upstream.Nakama, upstream.ServerKey, deadline, http.RequestAborted);
            // The game server puts the same request id on its own log lines.
            var headers = new Metadata { { "authorization", "Bearer " + session }, { Correlation.Header, http.Request.Headers[Correlation.Header].ToString() } };
            var response = await upstream.Nakama.RpcFuncAsync(rpc, headers, deadline, http.RequestAborted);
            return (StatusCode.OK, response.Payload);
        }
        catch (RpcException e)
        {
            if (e.StatusCode == StatusCode.Unauthenticated) upstream.Sessions.Forget(accessToken);
            return (e.StatusCode, JsonSerializer.Serialize(new { error = e.Status.Detail, message = e.Status.Detail, code = (int)e.StatusCode }));
        }
    }

    private static readonly Dictionary<StatusCode, int> Statuses = new()
    {
        [StatusCode.OK] = 200,
        [StatusCode.InvalidArgument] = 400,
        [StatusCode.FailedPrecondition] = 400,
        [StatusCode.OutOfRange] = 400,
        [StatusCode.Unauthenticated] = 401,
        [StatusCode.PermissionDenied] = 403,
        [StatusCode.NotFound] = 404,
        [StatusCode.AlreadyExists] = 409,
        [StatusCode.Aborted] = 409,
        [StatusCode.ResourceExhausted] = 429,
        [StatusCode.Unavailable] = 503,
        [StatusCode.DeadlineExceeded] = 504,
    };

    private static int HttpStatus(StatusCode code) => Statuses.GetValueOrDefault(code, 500);
}
