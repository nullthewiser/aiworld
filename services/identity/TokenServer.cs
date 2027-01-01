using System.Security.Cryptography.X509Certificates;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace Aiworld.Identity;

/// <summary>Storage, the sign-in cookie and the OpenIddict token server.</summary>
static class TokenServer
{
    public static void AddTokenServer(this IServiceCollection services, IdentityOptions options)
    {
        services.AddDbContext<DbContext>(o =>
        {
            if (string.IsNullOrEmpty(options.Database)) o.UseInMemoryDatabase("identity"); else o.UseNpgsql(options.Database);
            o.UseOpenIddict();
        });
        services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(o =>
        {
            o.Cookie.Name = "identity";
            o.ExpireTimeSpan = TimeSpan.FromHours(1);
        });
        services.AddAuthorization();
        var openiddict = services.AddOpenIddict()
            .AddCore(o => ConfigureStore(o, options))
            .AddServer(o => ConfigureServer(o, options))
            .AddValidation(o => { o.UseLocalServer(); o.UseAspNetCore(); });
        if (options.Providers.Length > 0) openiddict.AddExternalProviders(options);
    }

    private static void ConfigureStore(OpenIddictCoreBuilder core, IdentityOptions options)
    {
        var store = core.UseEntityFrameworkCore().UseDbContext<DbContext>();
        // The in-memory database (local runs without Postgres) cannot delete in bulk.
        if (string.IsNullOrEmpty(options.Database)) store.DisableBulkOperations();
    }

    private static void ConfigureServer(OpenIddictServerBuilder o, IdentityOptions options)
    {
        o.SetIssuer(new Uri(options.PublicUrl + "/auth"));
        o.SetAuthorizationEndpointUris("connect/authorize").SetTokenEndpointUris("connect/token")
         .SetUserInfoEndpointUris("connect/userinfo").SetEndSessionEndpointUris("connect/logout");
        o.AllowAuthorizationCodeFlow().RequireProofKeyForCodeExchange();
        o.AllowClientCredentialsFlow(); // API keys
        o.RegisterScopes(Scopes.Profile);
        var aspnet = o.UseAspNetCore().EnableAuthorizationEndpointPassthrough().EnableTokenEndpointPassthrough()
            .EnableUserInfoEndpointPassthrough().EnableEndSessionEndpointPassthrough();
        if (options.Development)
        {
            o.AddEphemeralEncryptionKey().AddEphemeralSigningKey();
            aspnet.DisableTransportSecurityRequirement(); // plain HTTP, local development only
            return;
        }
        // Production needs real certificates (PKCS#12) and HTTPS in front.
        var password = options.Config["Certificates:Password"];
        o.AddEncryptionCertificate(X509CertificateLoader.LoadPkcs12FromFile(options.Required("Certificates:Encryption"), password));
        o.AddSigningCertificate(X509CertificateLoader.LoadPkcs12FromFile(options.Required("Certificates:Signing"), password));
    }
}
