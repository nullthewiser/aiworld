// Web front door (backend-for-frontend): the browser holds an HttpOnly cookie, never a token.
using Aiworld.Platform;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.RateLimiting;
using Grpc.Core;
using Nakama.Protobuf;
using NakamaApi = Nakama.Protobuf.Nakama;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.HttpOverrides;
using Yarp.ReverseProxy.Configuration;
using Yarp.ReverseProxy.Transforms;

var builder = WebApplication.CreateBuilder(args);
builder.AddTelemetry();
var mtls = builder.AddMtls();
var config = builder.Configuration;
var publicUrl = (config["PublicUrl"] ?? "http://localhost:8080").TrimEnd('/');
var identityUrl = new Uri(config["Identity:Url"] ?? "http://identity:8080");
var dev = builder.Environment.IsDevelopment();
string Required(string key) => config[key] ?? throw new InvalidOperationException(key + " is required");

builder.Services.AddAuthentication(o =>
    {
        o.DefaultScheme = CookieAuthenticationDefaults.AuthenticationScheme;
        o.DefaultChallengeScheme = OpenIdConnectDefaults.AuthenticationScheme;
    })
    .AddCookie(o =>
    {
        o.Cookie.Name = "bff";
        o.ExpireTimeSpan = TimeSpan.FromMinutes(55); // shorter than the access token
        o.SlidingExpiration = false;
        o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = 401; return Task.CompletedTask; };
    })
    .AddOpenIdConnect(o =>
    {
        o.Authority = publicUrl + "/auth";
        o.ClientId = "gateway";
        o.ClientSecret = Required("GatewaySecret");
        o.ResponseType = "code";
        o.ResponseMode = "query";
        o.UsePkce = true;
        o.SaveTokens = true;
        o.UseTokenLifetime = false;
        o.MapInboundClaims = false;
        o.GetClaimsFromUserInfoEndpoint = true;
        o.TokenValidationParameters.NameClaimType = "name";
        o.Scope.Clear();
        o.Scope.Add("openid");
        o.Scope.Add("profile");
        o.RequireHttpsMetadata = !dev;
        // Server-to-server calls go straight to the identity service, over mutual TLS.
        o.BackchannelHttpHandler = new IdentityRoute(new Uri(publicUrl), identityUrl) { InnerHandler = mtls?.Handler(identityUrl.Host) ?? new SocketsHttpHandler() };
        o.PushedAuthorizationBehavior = PushedAuthorizationBehavior.Disable;
        if (dev) // plain HTTP: browsers drop SameSite=None cookies without Secure
        {
            o.CorrelationCookie.SameSite = o.NonceCookie.SameSite = SameSiteMode.Lax;
            o.CorrelationCookie.SecurePolicy = o.NonceCookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
        }
    });
builder.Services.AddAuthorization();
var nakamaGrpc = builder.Services.AddGrpcClient<NakamaApi.NakamaClient>(o => o.Address = new Uri(config["Nakama:Grpc"] ?? "http://nakama:7349"));
if (mtls is not null) nakamaGrpc.ConfigurePrimaryHttpMessageHandler(() => mtls.Handler());
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = 429;
    o.AddPolicy("player", http => RateLimitPartition.GetFixedWindowLimiter(
        http.User.Identity?.Name ?? http.Connection.RemoteIpAddress?.ToString() ?? "anonymous",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 120, Window = TimeSpan.FromMinutes(1) }));
});
builder.Services.AddReverseProxy()
    .LoadFromMemory(
        [new RouteConfig { RouteId = "auth", ClusterId = "identity", Match = new RouteMatch { Path = "/auth/{**rest}" } }],
        [new ClusterConfig { ClusterId = "identity", Destinations = new Dictionary<string, DestinationConfig> { ["a"] = new() { Address = identityUrl.ToString() } } }])
    .AddTransforms(t => t.AddOriginalHost(true))
    .ConfigureHttpClient((_, handler) =>
    {
        if (mtls is not null) handler.SslOptions = mtls.Handler(identityUrl.Host).SslOptions;
    });
// Traefik is the only client that can reach us (mutual TLS), so its forwarded headers are trusted.
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedProto | ForwardedHeaders.XForwardedFor;
    o.KnownIPNetworks.Clear();
    o.KnownProxies.Clear();
});

var app = builder.Build();
app.UseForwardedHeaders();
app.Use((http, next) =>
{
    var h = http.Response.Headers;
    h.XContentTypeOptions = "nosniff";
    h.XFrameOptions = "DENY";
    h["Referrer-Policy"] = "no-referrer";
    h["Permissions-Policy"] = "camera=(self), microphone=(self), geolocation=(self)";
    if (http.Request.IsHttps && !dev) h.StrictTransportSecurity = "max-age=31536000; includeSubDomains";
    return next();
});
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseRouting();
app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();

// A custom header cannot be sent cross-site without CORS, which is not enabled.
static bool FromOurPage(HttpContext http) => http.Request.Headers["X-CSRF"] == "1";

app.MapGet("/bff/login", () => Results.Challenge(new AuthenticationProperties { RedirectUri = "/" }, [OpenIdConnectDefaults.AuthenticationScheme]));
app.MapGet("/bff/user", (HttpContext http) => Results.Json(new { signedIn = http.User.Identity?.IsAuthenticated == true, name = http.User.Identity?.Name }));
app.MapPost("/bff/logout", async (HttpContext http) =>
{
    if (!FromOurPage(http)) return Results.StatusCode(403);
    await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
    return Results.NoContent();
});

// Calls a Nakama function as the signed-in player: REST from the browser, gRPC inside.
app.MapPost("/bff/rpc/{id}", async (string id, HttpContext http, NakamaApi.NakamaClient nakama) =>
{
    if (!FromOurPage(http)) return Results.StatusCode(403);
    if (!Regex.IsMatch(id, "^[a-z_]{1,40}$")) return Results.NotFound();
    using var reader = new StreamReader(http.Request.Body);
    var body = await reader.ReadToEndAsync();
    var deadline = DateTime.UtcNow.AddSeconds(15);

    var code = StatusCode.OK;
    string reply;
    try
    {
        var login = new AuthenticateCustomRequest { Create = true, Account = new AccountCustom { Id = "set-by-server" } };
        login.Account.Vars.Add("token", await http.GetTokenAsync("access_token") ?? "");
        var basic = Convert.ToBase64String(Encoding.UTF8.GetBytes(Required("Nakama:ServerKey") + ":"));
        var session = await nakama.AuthenticateCustomAsync(login, new Metadata { { "authorization", "Basic " + basic } }, deadline, http.RequestAborted);
        var response = await nakama.RpcFuncAsync(new Rpc { Id = id, Payload = body }, new Metadata { { "authorization", "Bearer " + session.Token } }, deadline, http.RequestAborted);
        reply = response.Payload;
    }
    catch (RpcException e)
    {
        code = e.StatusCode;
        reply = JsonSerializer.Serialize(new { error = e.Status.Detail, message = e.Status.Detail, code = (int)e.StatusCode });
    }

    var status = code switch
    {
        StatusCode.OK => 200,
        StatusCode.InvalidArgument or StatusCode.FailedPrecondition or StatusCode.OutOfRange => 400,
        StatusCode.Unauthenticated => 401,
        StatusCode.PermissionDenied => 403,
        StatusCode.NotFound => 404,
        StatusCode.AlreadyExists or StatusCode.Aborted => 409,
        StatusCode.ResourceExhausted => 429,
        StatusCode.Unavailable => 503,
        StatusCode.DeadlineExceeded => 504,
        _ => 500,
    };
    // Only count names Nakama knows, so a caller cannot invent endless series.
    AppMetrics.Actions.Add(1, new("action", status == 404 ? "unknown" : id), new("status", status));
    return Results.Content(reply, "application/json", Encoding.UTF8, status);
}).RequireAuthorization(p => p.AddAuthenticationSchemes(CookieAuthenticationDefaults.AuthenticationScheme).RequireAuthenticatedUser()).RequireRateLimiting("player");

app.MapReverseProxy();
app.MapGet("/health", () => "ok");
app.Run();

/// <summary>Sends calls aimed at the public sign-in address to the identity service directly.</summary>
sealed class IdentityRoute(Uri publicUrl, Uri identity) : DelegatingHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        if (request.RequestUri is { } uri && uri.Authority == publicUrl.Authority)
        {
            request.Headers.Host = publicUrl.Authority;
            request.Headers.TryAddWithoutValidation("X-Forwarded-Proto", publicUrl.Scheme);
            request.RequestUri = new UriBuilder(uri) { Scheme = identity.Scheme, Host = identity.Host, Port = identity.Port }.Uri;
        }
        return base.SendAsync(request, cancellationToken);
    }
}
