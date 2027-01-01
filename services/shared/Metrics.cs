using System.Diagnostics.Metrics;

namespace Aiworld.Platform;

// Application counters shown on the Grafana dashboards.
public static class AppMetrics
{
    public static readonly Meter Meter = new("Aiworld");
    public static readonly Counter<long> Logins = Meter.CreateCounter<long>("aiworld.logins");
    public static readonly Counter<long> Actions = Meter.CreateCounter<long>("aiworld.actions");
}
