using Microsoft.EntityFrameworkCore;
using OpenIddict.Abstractions;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace Aiworld.Identity;

/// <summary>Registers the gateway as the one first-party client.</summary>
static class GatewayClient
{
    public static async Task RegisterGatewayAsync(this WebApplication app, IdentityOptions options)
    {
        await using var scope = app.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<DbContext>().Database.EnsureCreatedAsync();
        var manager = scope.ServiceProvider.GetRequiredService<IOpenIddictApplicationManager>();
        var client = Describe(options);
        if (options.AdminUrl is { } admin)
        {
            client.RedirectUris.Add(new Uri(admin + "/signin-oidc"));
            client.PostLogoutRedirectUris.Add(new Uri(admin + "/signout-callback-oidc"));
        }
        var existing = await manager.FindByClientIdAsync("gateway");
        if (existing is null) await manager.CreateAsync(client); else await manager.UpdateAsync(existing, client);
    }

    private static OpenIddictApplicationDescriptor Describe(IdentityOptions options) => new()
    {
        ClientId = "gateway",
        ClientSecret = options.Required("GatewaySecret"),
        ClientType = ClientTypes.Confidential,
        RedirectUris = { new Uri(options.PublicUrl + "/signin-oidc") },
        PostLogoutRedirectUris = { new Uri(options.PublicUrl + "/signout-callback-oidc") },
        Permissions = { Permissions.Endpoints.Authorization, Permissions.Endpoints.Token, Permissions.Endpoints.EndSession,
            Permissions.GrantTypes.AuthorizationCode, Permissions.ResponseTypes.Code, Permissions.Scopes.Profile },
        Requirements = { Requirements.Features.ProofKeyForCodeExchange },
    };
}
