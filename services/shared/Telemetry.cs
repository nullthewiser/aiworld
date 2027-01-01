using OpenTelemetry;
using OpenTelemetry.Metrics;
using OpenTelemetry.Trace;

// OpenTelemetry traces, metrics and logs. Exports only when OTEL_EXPORTER_OTLP_ENDPOINT is set.
public static class Telemetry
{
    public static void AddTelemetry(this WebApplicationBuilder builder)
    {
        if (string.IsNullOrEmpty(builder.Configuration["OTEL_EXPORTER_OTLP_ENDPOINT"])) return;
        builder.Logging.AddOpenTelemetry();
        builder.Services.AddOpenTelemetry()
            .WithTracing(t => t.AddAspNetCoreInstrumentation().AddHttpClientInstrumentation())
            .WithMetrics(m => m.AddMeter("Aiworld", "System.Runtime").AddAspNetCoreInstrumentation().AddHttpClientInstrumentation())
            .UseOtlpExporter();
    }
}
