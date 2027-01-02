using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.AspNetCore.StaticFiles;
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
    // Models, towns and icons keep their names between releases: kept a day, then used while checked for a week.
    private const string Lasting = "public, max-age=86400, stale-while-revalidate=604800";

    // The app's own files travel compressed. Pages and JSON are left alone: compressing an answer that holds a
    // secret beside text a caller chose can give the secret away (BREACH).
    public static void AddCompressedFiles(this IServiceCollection services) => services.AddResponseCompression(o =>
    {
        o.EnableForHttps = true;
        o.MimeTypes = ["text/javascript", "text/css", "application/wasm", "image/svg+xml", "model/gltf+json", "model/gltf-binary"];
    });

    public static StaticFileOptions Files() => new()
    {
        ContentTypeProvider = Types(),
        OnPrepareResponse = c => c.Context.Response.Headers[HeaderNames.CacheControl] =
            For(c.Context.Request.Path),
    };

    // The framework does not know 3D models, and does not serve a file whose type it does not know.
    private static FileExtensionContentTypeProvider Types()
    {
        var types = new FileExtensionContentTypeProvider();
        types.Mappings[".glb"] = "model/gltf-binary";
        types.Mappings[".gltf"] = "model/gltf+json";
        return types;
    }

    private static string For(PathString path)
    {
        if (path.StartsWithSegments("/assets"))
            return Forever;
        return path.StartsWithSegments("/models") || path.StartsWithSegments("/towns") || path.Value is "/icon.png" or "/icon.svg"
            ? Lasting
            : Revalidate;
    }

    // Answers about a signed-in player must never be stored or shared.
    public static void UsePrivateResponses(this WebApplication app) => app.Use((http, next) =>
    {
        var path = http.Request.Path;
        if (path.StartsWithSegments("/bff") || path.StartsWithSegments("/auth") || path.StartsWithSegments("/signin-oidc"))
            http.Response.Headers[HeaderNames.CacheControl] = Never;
        return next();
    });
}
