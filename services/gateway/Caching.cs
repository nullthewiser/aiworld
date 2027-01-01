using Microsoft.Net.Http.Headers;

namespace Aiworld.Gateway;

/// <summary>
/// What browsers and proxies may keep. The web build names files in assets/ after their content, so a new
/// release has new names (that is the cache bust): those never expire, everything else is checked each time.
/// </summary>
static class Caching
{
    private const string Forever = "public, max-age=31536000, immutable";
    private const string Revalidate = "no-cache";
    private const string Never = "no-store";

    public static StaticFileOptions Files() => new()
    {
        OnPrepareResponse = c => c.Context.Response.Headers[HeaderNames.CacheControl] =
            c.Context.Request.Path.StartsWithSegments("/assets") ? Forever : Revalidate,
    };

    // Answers about a signed-in player must never be stored or shared.
    public static void UsePrivateResponses(this WebApplication app) => app.Use((http, next) =>
    {
        var path = http.Request.Path;
        if (path.StartsWithSegments("/bff") || path.StartsWithSegments("/auth") || path.StartsWithSegments("/signin-oidc"))
            http.Response.Headers[HeaderNames.CacheControl] = Never;
        return next();
    });
}
