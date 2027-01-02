namespace Aiworld.Platform;

// One id follows a request through every service: it is on each log line, passed on, and sent back to the caller.
public static class Correlation
{
    public const string Header = "X-Correlation-ID";
    private const int Longest = 64;

    public static IApplicationBuilder UseCorrelation(this IApplicationBuilder app) => app.Use(async (http, next) =>
    {
        var given = http.Request.Headers[Header].ToString();
        // A caller's own id is kept only when it cannot forge or flood a log line.
        var id = IsSafe(given) ? given : http.TraceIdentifier;
        http.Request.Headers[Header] = id;
        http.Response.Headers[Header] = id;
        var logger = http.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("Aiworld.Request");
        using (logger.BeginScope(new Dictionary<string, object> { ["CorrelationId"] = id }))
        {
            await next(http);
        }
    });

    private static bool IsSafe(string id) => id.Length is > 0 and <= Longest && id.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or ':' or '.' or '_');
}
