using Aiworld.Platform;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Aiworld.Gateway;

/// <summary>Cookie session for the browser, OpenID Connect towards the identity service.</summary>
static class SignIn
{
    public static void AddSignIn(this IServiceCollection services, GatewayOptions options, Mtls? mtls)
    {
        services.AddAuthentication(o =>
            {
                o.DefaultScheme = CookieAuthenticationDefaults.AuthenticationScheme;
                o.DefaultChallengeScheme = OpenIdConnectDefaults.AuthenticationScheme;
            })
            .AddCookie(ConfigureCookie)
            .AddOpenIdConnect(o => ConfigureOpenId(o, options, mtls));
        services.AddDistributedMemoryCache();
        services.TryAddSingleton(TimeProvider.System);
        services.AddSingleton<SessionStore>();
        services.AddOptions<CookieAuthenticationOptions>(CookieAuthenticationDefaults.AuthenticationScheme)
            .Configure<SessionStore>((o, store) => o.SessionStore = store);
        services.AddAuthorization();
    }

    private static void ConfigureCookie(CookieAuthenticationOptions o)
    {
        o.Cookie.Name = "bff";
        o.ExpireTimeSpan = TimeSpan.FromMinutes(55); // shorter than the access token
        o.SlidingExpiration = false;
        o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = 401; return Task.CompletedTask; };
    }

    private static void ConfigureOpenId(OpenIdConnectOptions o, GatewayOptions options, Mtls? mtls)
    {
        o.Authority = options.PublicUrl + "/auth";
        o.ClientId = "gateway";
        o.ClientSecret = options.Required("GatewaySecret");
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
        o.RequireHttpsMetadata = !options.Development;
        // Server-to-server calls go straight to the identity service, over mutual TLS.
        o.BackchannelHttpHandler = new IdentityRoute(new Uri(options.PublicUrl), options.Identity) { InnerHandler = mtls?.Handler(options.Identity.Host) ?? new SocketsHttpHandler() };
        o.PushedAuthorizationBehavior = PushedAuthorizationBehavior.Disable;
        if (options.Development) AllowPlainHttp(o);
    }

    // Browsers drop SameSite=None cookies without Secure.
    private static void AllowPlainHttp(OpenIdConnectOptions o)
    {
        o.CorrelationCookie.SameSite = o.NonceCookie.SameSite = SameSiteMode.Lax;
        o.CorrelationCookie.SecurePolicy = o.NonceCookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
    }
}
