using OpenTelemetry;
using OpenTelemetry.Exporter;
using OpenTelemetry.Metrics;
using OpenTelemetry.Trace;

namespace Aiworld.Platform;

// OpenTelemetry traces, metrics and logs. Exports only when OTEL_EXPORTER_OTLP_ENDPOINT is set.
public static class Telemetry
{
    public static void AddTelemetry(this WebApplicationBuilder builder)
    {
        if (string.IsNullOrEmpty(builder.Configuration["OTEL_EXPORTER_OTLP_ENDPOINT"])) return;
        builder.Logging.AddOpenTelemetry(o => o.IncludeScopes = true);
        // Inside the platform the collector also requires mutual TLS (use OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf).
        if (Mtls.From(builder.Configuration) is { } mtls)
            builder.Services.ConfigureAll<OtlpExporterOptions>(o => o.HttpClientFactory = () => new HttpClient(mtls.Handler()));
        builder.Services.AddOpenTelemetry()
            .WithTracing(t => t.AddAspNetCoreInstrumentation().AddHttpClientInstrumentation())
            .WithMetrics(m => m.AddMeter("Aiworld", "System.Runtime").AddAspNetCoreInstrumentation().AddHttpClientInstrumentation())
            .UseOtlpExporter();
    }
}
