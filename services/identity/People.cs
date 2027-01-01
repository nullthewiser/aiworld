using OpenIddict.Abstractions;
using System.Security.Claims;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace Aiworld.Identity;

static class People
{
    public static ClaimsPrincipal Person(string subject, string name, string scheme)
    {
        var identity = new ClaimsIdentity(scheme, Claims.Name, Claims.Role);
        identity.AddClaim(Claims.Subject, subject);
        identity.AddClaim(Claims.Name, name);
        return new ClaimsPrincipal(identity);
    }

    /// <summary>Only ever send people back to a page on this site.</summary>
    public static string Local(string? url) => url is ['/', not '/' and not '\\', ..] or "/" ? url : "/";
}
