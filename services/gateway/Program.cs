// Web front door (backend-for-frontend): the browser holds an HttpOnly cookie, never a token.
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Yarp.ReverseProxy.Configuration;
using Yarp.ReverseProxy.Transforms;

var builder = WebApplication.CreateBuilder(args);
builder.AddTelemetry();
var config = builder.Configuration;
var publicUrl = (config["PublicUrl"] ?? "http://localhost:8080").TrimEnd('/');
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
        o.PushedAuthorizationBehavior = PushedAuthorizationBehavior.Disable;
        if (dev) // plain HTTP: browsers drop SameSite=None cookies without Secure
        {
            o.CorrelationCookie.SameSite = o.NonceCookie.SameSite = SameSiteMode.Lax;
            o.CorrelationCookie.SecurePolicy = o.NonceCookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
        }
    });
builder.Services.AddAuthorization();
builder.Services.AddHttpClient("nakama", c => c.BaseAddress = new Uri(config["Nakama:Url"] ?? "http://nakama:7350"));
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
        [new ClusterConfig { ClusterId = "identity", Destinations = new Dictionary<string, DestinationConfig> { ["a"] = new() { Address = config["Identity:Url"] ?? "http://identity:8080" } } }])
    .AddTransforms(t => t.AddOriginalHost(true));

var app = builder.Build();
app.Use((http, next) =>
{
    var h = http.Response.Headers;
    h.XContentTypeOptions = "nosniff";
    h.XFrameOptions = "DENY";
    h["Referrer-Policy"] = "no-referrer";
    h["Permissions-Policy"] = "camera=(self), microphone=(self), geolocation=(self)";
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

// Calls a Nakama function as the signed-in player.
app.MapPost("/bff/rpc/{id}", async (string id, HttpContext http, IHttpClientFactory clients) =>
{
    if (!FromOurPage(http)) return Results.StatusCode(403);
    if (!Regex.IsMatch(id, "^[a-z_]{1,40}$")) return Results.NotFound();
    using var reader = new StreamReader(http.Request.Body);
    var body = await reader.ReadToEndAsync();
    var nakama = clients.CreateClient("nakama");

    var login = new HttpRequestMessage(HttpMethod.Post, "/v2/account/authenticate/custom?create=true");
    login.Headers.Authorization = new AuthenticationHeaderValue("Basic", Convert.ToBase64String(Encoding.UTF8.GetBytes(Required("Nakama:ServerKey") + ":")));
    login.Content = JsonContent.Create(new { id = "set-by-server", vars = new { token = await http.GetTokenAsync("access_token") } });
    using var session = await nakama.SendAsync(login, http.RequestAborted);
    if (!session.IsSuccessStatusCode) return Results.StatusCode(401);
    var token = JsonDocument.Parse(await session.Content.ReadAsStringAsync()).RootElement.GetProperty("token").GetString();

    var rpc = new HttpRequestMessage(HttpMethod.Post, $"/v2/rpc/{id}?unwrap=true") { Content = new StringContent(body, Encoding.UTF8, "application/json") };
    rpc.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
    using var response = await nakama.SendAsync(rpc, http.RequestAborted);
    // Only count names Nakama knows, so a caller cannot invent endless series.
    AppMetrics.Actions.Add(1, new("action", response.StatusCode == System.Net.HttpStatusCode.NotFound ? "unknown" : id), new("status", (int)response.StatusCode));
    return Results.Content(await response.Content.ReadAsStringAsync(), "application/json", Encoding.UTF8, (int)response.StatusCode);
}).RequireAuthorization(p => p.AddAuthenticationSchemes(CookieAuthenticationDefaults.AuthenticationScheme).RequireAuthenticatedUser()).RequireRateLimiting("player");

app.MapReverseProxy();
app.MapGet("/health", () => "ok");
app.Run();
