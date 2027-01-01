namespace Aiworld.Identity;

/// <summary>Microsoft, Google and Facebook, each only when it has a client id.</summary>
static class ExternalProviders
{
    public static void AddExternalProviders(this OpenIddictBuilder openiddict, IdentityOptions options) => openiddict.AddClient(o =>
    {
        o.AllowAuthorizationCodeFlow();
        o.AddEphemeralEncryptionKey().AddEphemeralSigningKey();
        var aspnet = o.UseAspNetCore().EnableRedirectionEndpointPassthrough();
        if (options.Development) aspnet.DisableTransportSecurityRequirement();
        o.UseSystemNetHttp();
        o.SetRedirectionEndpointUris(options.Providers.Select(p => $"callback/login/{p.ToLowerInvariant()}").ToArray());
        var web = o.UseWebProviders();
        foreach (var provider in options.Providers) Register(web, provider, options);
    });

    private static void Register(OpenIddictClientWebIntegrationBuilder web, string provider, IdentityOptions options)
    {
        var id = options.Required($"Providers:{provider}:ClientId");
        var secret = options.Required($"Providers:{provider}:ClientSecret");
        var redirect = $"callback/login/{provider.ToLowerInvariant()}";
        _ = provider switch
        {
            "Microsoft" => web.AddMicrosoft(m => m.SetClientId(id).SetClientSecret(secret).SetRedirectUri(redirect).AddScopes("profile")),
            "Google" => web.AddGoogle(g => g.SetClientId(id).SetClientSecret(secret).SetRedirectUri(redirect).AddScopes("profile")),
            _ => web.AddFacebook(f => f.SetClientId(id).SetClientSecret(secret).SetRedirectUri(redirect)),
        };
    }
}
