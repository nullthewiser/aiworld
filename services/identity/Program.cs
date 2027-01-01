// Sign-in server: OpenIddict issues tokens; Microsoft, Google and Facebook are used when configured.
using Aiworld.Platform;
using System.Security.Claims;
using System.Text.Encodings.Web;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using OpenIddict.Abstractions;
using OpenIddict.Client.AspNetCore;
using OpenIddict.Server.AspNetCore;
using OpenIddict.Validation.AspNetCore;
using static OpenIddict.Abstractions.OpenIddictConstants;

var builder = WebApplication.CreateBuilder(args);
builder.AddTelemetry();
var mtls = builder.AddMtls();
// Only services holding a certificate we issued can connect, so their forwarded headers are trusted.
builder.Services.Configure<Microsoft.AspNetCore.Builder.ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = Microsoft.AspNetCore.HttpOverrides.ForwardedHeaders.XForwardedProto;
    o.KnownIPNetworks.Clear();
    o.KnownProxies.Clear();
});
var config = builder.Configuration;
var publicUrl = (config["PublicUrl"] ?? "http://localhost:8080").TrimEnd('/');
var dev = builder.Environment.IsDevelopment();
var devLogin = dev && config.GetValue<bool>("DevLogin");
var database = config.GetConnectionString("Identity");
string[] providers = ["Microsoft", "Google", "Facebook"];
var enabled = providers.Where(p => !string.IsNullOrEmpty(config[$"Providers:{p}:ClientId"])).ToArray();

builder.Services.AddDbContext<DbContext>(o =>
{
    if (string.IsNullOrEmpty(database)) o.UseInMemoryDatabase("identity"); else o.UseNpgsql(database);
    o.UseOpenIddict();
});
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(o =>
{
    o.Cookie.Name = "identity";
    o.ExpireTimeSpan = TimeSpan.FromHours(1);
});
builder.Services.AddAuthorization();

var openiddict = builder.Services.AddOpenIddict()
    .AddCore(o => o.UseEntityFrameworkCore().UseDbContext<DbContext>())
    .AddServer(o =>
    {
        o.SetIssuer(new Uri(publicUrl + "/auth"));
        o.SetAuthorizationEndpointUris("connect/authorize").SetTokenEndpointUris("connect/token")
         .SetUserInfoEndpointUris("connect/userinfo").SetEndSessionEndpointUris("connect/logout");
        o.AllowAuthorizationCodeFlow().RequireProofKeyForCodeExchange();
        o.RegisterScopes(Scopes.Profile);
        var aspnet = o.UseAspNetCore().EnableAuthorizationEndpointPassthrough().EnableTokenEndpointPassthrough()
            .EnableUserInfoEndpointPassthrough().EnableEndSessionEndpointPassthrough();
        if (dev)
        {
            o.AddEphemeralEncryptionKey().AddEphemeralSigningKey();
            aspnet.DisableTransportSecurityRequirement(); // plain HTTP, local development only
        }
        else
        {
            // Production needs real certificates (PKCS#12) and HTTPS in front.
            o.AddEncryptionCertificate(System.Security.Cryptography.X509Certificates.X509CertificateLoader.LoadPkcs12FromFile(config["Certificates:Encryption"]!, config["Certificates:Password"]));
            o.AddSigningCertificate(System.Security.Cryptography.X509Certificates.X509CertificateLoader.LoadPkcs12FromFile(config["Certificates:Signing"]!, config["Certificates:Password"]));
        }
    })
    .AddValidation(o => { o.UseLocalServer(); o.UseAspNetCore(); });

if (enabled.Length > 0)
{
    openiddict.AddClient(o =>
    {
        o.AllowAuthorizationCodeFlow();
        o.AddEphemeralEncryptionKey().AddEphemeralSigningKey();
        var aspnet = o.UseAspNetCore().EnableRedirectionEndpointPassthrough();
        if (dev) aspnet.DisableTransportSecurityRequirement();
        o.UseSystemNetHttp();
        o.SetRedirectionEndpointUris(enabled.Select(p => $"callback/login/{p.ToLowerInvariant()}").ToArray());
        var web = o.UseWebProviders();
        string Id(string p) => config[$"Providers:{p}:ClientId"]!;
        string Secret(string p) => config[$"Providers:{p}:ClientSecret"]!;
        if (enabled.Contains("Microsoft")) web.AddMicrosoft(m => m.SetClientId(Id("Microsoft")).SetClientSecret(Secret("Microsoft")).SetRedirectUri("callback/login/microsoft").AddScopes("profile"));
        if (enabled.Contains("Google")) web.AddGoogle(g => g.SetClientId(Id("Google")).SetClientSecret(Secret("Google")).SetRedirectUri("callback/login/google").AddScopes("profile"));
        if (enabled.Contains("Facebook")) web.AddFacebook(f => f.SetClientId(Id("Facebook")).SetClientSecret(Secret("Facebook")).SetRedirectUri("callback/login/facebook"));
    });
}

var app = builder.Build();
app.UseForwardedHeaders();
app.UsePathBase("/auth");
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();

// Register the gateway as the one first-party client.
await using (var scope = app.Services.CreateAsyncScope())
{
    await scope.ServiceProvider.GetRequiredService<DbContext>().Database.EnsureCreatedAsync();
    var manager = scope.ServiceProvider.GetRequiredService<IOpenIddictApplicationManager>();
    var client = new OpenIddictApplicationDescriptor
    {
        ClientId = "gateway",
        ClientSecret = config["GatewaySecret"] ?? throw new InvalidOperationException("GatewaySecret is required"),
        ClientType = ClientTypes.Confidential,
        RedirectUris = { new Uri(publicUrl + "/signin-oidc") },
        PostLogoutRedirectUris = { new Uri(publicUrl + "/signout-callback-oidc") },
        Permissions = { Permissions.Endpoints.Authorization, Permissions.Endpoints.Token, Permissions.Endpoints.EndSession,
            Permissions.GrantTypes.AuthorizationCode, Permissions.ResponseTypes.Code, Permissions.Scopes.Profile },
        Requirements = { Requirements.Features.ProofKeyForCodeExchange },
    };
    var existing = await manager.FindByClientIdAsync("gateway");
    if (existing is null) await manager.CreateAsync(client); else await manager.UpdateAsync(existing, client);
}

// Only ever send people back to a page on this site.
static string Local(string? url) => url is ['/', not '/' and not '\\', ..] or "/" ? url : "/";

static ClaimsPrincipal Person(string subject, string name, string scheme)
{
    var identity = new ClaimsIdentity(scheme, Claims.Name, Claims.Role);
    identity.AddClaim(Claims.Subject, subject);
    identity.AddClaim(Claims.Name, name);
    return new ClaimsPrincipal(identity);
}

app.MapGet("/login", (string? returnUrl) =>
{
    var back = HtmlEncoder.Default.Encode(Local(returnUrl));
    var links = string.Concat(enabled.Select(p => $"<p><a href=\"/auth/login/{p.ToLowerInvariant()}?returnUrl={Uri.EscapeDataString(Local(returnUrl))}\">Continue with {p}</a></p>"));
    var form = devLogin ? $"<form method=\"post\" action=\"/auth/login/dev\"><input type=\"hidden\" name=\"returnUrl\" value=\"{back}\"><label>Test user <input name=\"name\" required></label> <button>Sign in</button></form>" : "";
    var none = links.Length + form.Length == 0 ? "<p>No sign-in method is configured.</p>" : "";
    return Results.Content($"<!doctype html><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\"><title>Sign in</title><h1>Sign in</h1>{links}{form}{none}", "text/html");
});

if (devLogin)
{
    app.MapPost("/login/dev", async (HttpContext http) =>
    {
        var form = await http.Request.ReadFormAsync();
        var name = form["name"].ToString();
        if (!Regex.IsMatch(name, "^[A-Za-z0-9_-]{2,20}$")) return Results.BadRequest("2-20 letters or digits");
        AppMetrics.Logins.Add(1, new KeyValuePair<string, object?>("provider", "dev"));
        await http.SignInAsync(Person("dev:" + name.ToLowerInvariant(), name, CookieAuthenticationDefaults.AuthenticationScheme));
        return Results.Redirect(Local(form["returnUrl"]));
    });
}

app.MapGet("/login/{provider}", (string provider, string? returnUrl) =>
{
    var name = enabled.FirstOrDefault(p => p.Equals(provider, StringComparison.OrdinalIgnoreCase));
    return name is null ? Results.NotFound() : Results.Challenge(
        new AuthenticationProperties(new Dictionary<string, string?> { [OpenIddictClientAspNetCoreConstants.Properties.ProviderName] = name }) { RedirectUri = Local(returnUrl) },
        [OpenIddictClientAspNetCoreDefaults.AuthenticationScheme]);
});

if (enabled.Length > 0)
{
    app.MapMethods("/callback/login/{provider}", ["GET", "POST"], async (string provider, HttpContext http) =>
    {
        var result = await http.AuthenticateAsync(OpenIddictClientAspNetCoreDefaults.AuthenticationScheme);
        var id = result.Principal?.GetClaim(Claims.Subject) ?? result.Principal?.GetClaim("id");
        if (id is null) return Results.Unauthorized();
        AppMetrics.Logins.Add(1, new KeyValuePair<string, object?>("provider", provider.ToLowerInvariant()));
        await http.SignInAsync(Person($"{provider.ToLowerInvariant()}:{id}", result.Principal!.GetClaim(Claims.Name) ?? "Player", CookieAuthenticationDefaults.AuthenticationScheme));
        return Results.Redirect(Local(result.Properties?.RedirectUri));
    });
}

app.MapMethods("/connect/authorize", ["GET", "POST"], async (HttpContext http) =>
{
    var request = http.GetOpenIddictServerRequest()!;
    var signedIn = await http.AuthenticateAsync(CookieAuthenticationDefaults.AuthenticationScheme);
    if (!signedIn.Succeeded)
        return Results.Redirect("/auth/login?returnUrl=" + Uri.EscapeDataString(http.Request.PathBase + http.Request.Path + http.Request.QueryString));
    var person = Person(signedIn.Principal.GetClaim(Claims.Subject)!, signedIn.Principal.GetClaim(Claims.Name)!, OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
    person.SetScopes(request.GetScopes());
    person.SetDestinations(_ => [Destinations.AccessToken, Destinations.IdentityToken]);
    return Results.SignIn(person, authenticationScheme: OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
});

app.MapPost("/connect/token", async (HttpContext http) =>
{
    var result = await http.AuthenticateAsync(OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
    return Results.SignIn(result.Principal!, authenticationScheme: OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
});

app.MapMethods("/connect/userinfo", ["GET", "POST"], (ClaimsPrincipal user) =>
        Results.Json(new { sub = user.GetClaim(Claims.Subject), name = user.GetClaim(Claims.Name) }))
    .RequireAuthorization(p => p.AddAuthenticationSchemes(OpenIddictValidationAspNetCoreDefaults.AuthenticationScheme).RequireAuthenticatedUser());

app.MapMethods("/connect/logout", ["GET", "POST"], async (HttpContext http) =>
{
    await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
    return Results.SignOut(new AuthenticationProperties { RedirectUri = "/" }, [OpenIddictServerAspNetCoreDefaults.AuthenticationScheme]);
});

app.MapGet("/health", () => "ok");
app.Run();
