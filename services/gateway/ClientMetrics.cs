using System.Net.Http.Headers;
using Aiworld.Platform;
using Microsoft.AspNetCore.Authentication.Cookies;

namespace Aiworld.Gateway;

/// <summary>Passes a signed-in player's performance numbers (OTLP over JSON) on to the collector.</summary>
static class ClientMetrics
{
    private const int Largest = 256 * 1024;

    public static void AddClientMetrics(this IServiceCollection services, GatewayOptions options, Mtls? mtls)
    {
        var collector = services.AddHttpClient("telemetry", c => c.Timeout = TimeSpan.FromSeconds(5));
        if (mtls is not null && Endpoint(options, "metrics") is { } endpoint) collector.ConfigurePrimaryHttpMessageHandler(() => mtls.Handler(endpoint.Host));
    }

    public static void MapClientMetrics(this WebApplication app, GatewayOptions options) =>
        app.MapPost("/bff/telemetry/{signal:regex(^(metrics|logs)$)}", (string signal, HttpContext http, IHttpClientFactory clients) => ReceiveAsync(http, clients, Endpoint(options, signal)))
            .RequireAuthorization(p => p.AddAuthenticationSchemes(CookieAuthenticationDefaults.AuthenticationScheme).RequireAuthenticatedUser())
            .RequireRateLimiting("player");

    private static Uri? Endpoint(GatewayOptions options, string signal) =>
        (options.Config["ClientTelemetry:Endpoint"] ?? options.Config["OTEL_EXPORTER_OTLP_ENDPOINT"]) is { Length: > 0 } url
            ? new Uri(url.TrimEnd('/') + "/v1/" + signal)
            : null;

    private static async Task<IResult> ReceiveAsync(HttpContext http, IHttpClientFactory clients, Uri? collector)
    {
        // A custom header cannot be sent cross-site without CORS, which is not enabled.
        if (http.Request.Headers["X-CSRF"] != "1") return Results.StatusCode(403);
        if (!http.Request.HasJsonContentType()) return Results.StatusCode(415);
        if (http.Request.ContentLength is not (> 0 and <= Largest)) return Results.StatusCode(413);
        if (collector is null) return Results.Json(new { });
        using var body = new StreamContent(http.Request.Body);
        body.Headers.ContentType = new MediaTypeHeaderValue("application/json");
        return await ForwardAsync(clients.CreateClient("telemetry"), collector, body, http.RequestAborted);
    }

    private static async Task<IResult> ForwardAsync(HttpClient client, Uri collector, HttpContent body, CancellationToken stop)
    {
        try
        {
            using var reply = await client.PostAsync(collector, body, stop);
            return reply.IsSuccessStatusCode ? Results.Json(new { }) : Results.StatusCode(502);
        }
        catch (HttpRequestException)
        {
            return Results.StatusCode(502);
        }
    }
}
