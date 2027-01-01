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
        app.MapGet("/bff/user", (HttpContext http) => Results.Json(new { signedIn = http.User.Identity?.IsAuthenticated == true, name = http.User.Identity?.Name }));
        app.MapPost("/bff/logout", (Delegate)LogoutAsync);
        app.MapPost("/bff/rpc/{id}", (string id, HttpContext http, NakamaApi.NakamaClient nakama) => RpcAsync(id, http, nakama, options.Required("Nakama:ServerKey")))
            .RequireAuthorization(p => p.AddAuthenticationSchemes(CookieAuthenticationDefaults.AuthenticationScheme).RequireAuthenticatedUser())
            .RequireRateLimiting("player");
    }

    // A custom header cannot be sent cross-site without CORS, which is not enabled.
    private static bool FromOurPage(HttpContext http) => http.Request.Headers["X-CSRF"] == "1";

    [GeneratedRegex("^[a-z_]{1,40}$")]
    private static partial Regex RpcName();

    private static async Task<IResult> LogoutAsync(HttpContext http)
    {
        if (!FromOurPage(http)) return Results.StatusCode(403);
        await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return Results.NoContent();
    }

    /// <summary>Calls a Nakama function as the signed-in player: REST from the browser, gRPC inside.</summary>
    private static async Task<IResult> RpcAsync(string id, HttpContext http, NakamaApi.NakamaClient nakama, string serverKey)
    {
        if (!FromOurPage(http)) return Results.StatusCode(403);
        if (!RpcName().IsMatch(id)) return Results.NotFound();
        using var reader = new StreamReader(http.Request.Body);
        var body = await reader.ReadToEndAsync();
        var (code, reply) = await CallAsync(new Rpc { Id = id, Payload = body }, http, nakama, serverKey);
        var status = HttpStatus(code);
        // Only count names Nakama knows, so a caller cannot invent endless series.
        AppMetrics.Actions.Add(1, new("action", status == 404 ? "unknown" : id), new("status", status));
        return Results.Content(reply, "application/json", Encoding.UTF8, status);
    }

    private static async Task<(StatusCode, string)> CallAsync(Rpc rpc, HttpContext http, NakamaApi.NakamaClient nakama, string serverKey)
    {
        var deadline = DateTime.UtcNow.AddSeconds(15);
        try
        {
            var login = new AuthenticateCustomRequest { Create = true, Account = new AccountCustom { Id = "set-by-server" } };
            login.Account.Vars.Add("token", await http.GetTokenAsync("access_token") ?? "");
            var basic = Convert.ToBase64String(Encoding.UTF8.GetBytes(serverKey + ":"));
            var session = await nakama.AuthenticateCustomAsync(login, new Metadata { { "authorization", "Basic " + basic } }, deadline, http.RequestAborted);
            var response = await nakama.RpcFuncAsync(rpc, new Metadata { { "authorization", "Bearer " + session.Token } }, deadline, http.RequestAborted);
            return (StatusCode.OK, response.Payload);
        }
        catch (RpcException e)
        {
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
