using System.Security.Claims;
using Microsoft.AspNetCore;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using OpenIddict.Abstractions;
using OpenIddict.Server.AspNetCore;
using OpenIddict.Validation.AspNetCore;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace Aiworld.Identity;

/// <summary>The OpenID Connect endpoints.</summary>
static class ConnectEndpoints
{
    public static void MapConnect(this WebApplication app)
    {
        app.MapMethods("/connect/authorize", ["GET", "POST"], (Delegate)AuthorizeAsync);
        app.MapPost("/connect/token", (Delegate)TokenAsync);
        app.MapMethods("/connect/userinfo", ["GET", "POST"], (ClaimsPrincipal user) =>
                Results.Json(new { sub = user.GetClaim(Claims.Subject), name = user.GetClaim(Claims.Name), via = user.GetClaim(Keys.Via), may = user.GetClaim(Keys.May) }))
            .RequireAuthorization(p => p.AddAuthenticationSchemes(OpenIddictValidationAspNetCoreDefaults.AuthenticationScheme).RequireAuthenticatedUser());
        app.MapMethods("/connect/logout", ["GET", "POST"], (Delegate)LogoutAsync);
    }

    private static async Task<IResult> AuthorizeAsync(HttpContext http)
    {
        var request = http.GetOpenIddictServerRequest()!;
        var signedIn = await http.AuthenticateAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        if (!signedIn.Succeeded)
            return Results.Redirect("/auth/login?returnUrl=" + Uri.EscapeDataString(http.Request.PathBase + http.Request.Path + http.Request.QueryString));
        var person = People.Person(signedIn.Principal.GetClaim(Claims.Subject)!, signedIn.Principal.GetClaim(Claims.Name)!, OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
        person.SetScopes(request.GetScopes());
        person.SetDestinations(_ => [Destinations.AccessToken, Destinations.IdentityToken]);
        return Results.SignIn(person, authenticationScheme: OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
    }

    private static async Task<IResult> TokenAsync(HttpContext http, IOpenIddictApplicationManager apps)
    {
        var request = http.GetOpenIddictServerRequest()!;
        if (request.IsClientCredentialsGrantType()) return await KeyTokenAsync(apps, request.ClientId!);
        var result = await http.AuthenticateAsync(OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
        return Results.SignIn(result.Principal!, authenticationScheme: OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
    }

    private static async Task<IResult> KeyTokenAsync(IOpenIddictApplicationManager apps, string clientId)
    {
        const string scheme = "OpenIddict.Server.AspNetCore";
        if (await Keys.PrincipalAsync(apps, clientId, scheme) is not { } person)
            return Results.Forbid(authenticationSchemes: [scheme]);
        person.SetDestinations(_ => [Destinations.AccessToken]);
        return Results.SignIn(person, authenticationScheme: scheme);
    }

    private static async Task<IResult> LogoutAsync(HttpContext http)
    {
        await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return Results.SignOut(new AuthenticationProperties { RedirectUri = "/" }, [OpenIddictServerAspNetCoreDefaults.AuthenticationScheme]);
    }
}
