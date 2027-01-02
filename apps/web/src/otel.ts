// Sends the recording as OpenTelemetry metrics to the game's own address, which passes it on.
import { MeterProvider, PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { SeverityNumber } from '@opentelemetry/api';
import { BatchLogRecordProcessor, LoggerProvider } from '@opentelemetry/sdk-logs';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import type { Sample } from './perf.ts';
import type { Entry } from './log.ts';

const EVERY = 10_000;
const SEVERITY: Record<Entry['level'], SeverityNumber> = { debug: SeverityNumber.DEBUG, info: SeverityNumber.INFO, warn: SeverityNumber.WARN, error: SeverityNumber.ERROR };

/** `url` is the address for both: `/metrics` and `/logs` are added to it. */
export function exporter(url: string, about: Record<string, string | number>) {
  const resource = resourceFromAttributes({ 'service.name': 'aiworld-client', 'session.id': crypto.randomUUID(), ...Object.fromEntries(Object.entries(about).map(([k, v]) => ['device.' + k, v])) });
  const to = (signal: string) => ({ url: `${url}/${signal}`, headers: { 'X-CSRF': '1' }, timeoutMillis: 3000 });
  const provider = new MeterProvider({
    resource,
    readers: [new PeriodicExportingMetricReader({ exporter: new OTLPMetricExporter(to('metrics')), exportIntervalMillis: EVERY, exportTimeoutMillis: 4000 })],
  });
  const logs = new LoggerProvider({ resource, processors: [new BatchLogRecordProcessor({ exporter: new OTLPLogExporter(to('logs')), scheduledDelayMillis: EVERY })] });
  const writer = logs.getLogger('aiworld.screens');
  const say = (e: Entry) => { writer.emit({ severityNumber: SEVERITY[e.level], severityText: e.level, body: e.text, attributes: { 'event.name': e.event, 'app.screen': e.screen } }); };
  const meter = provider.getMeter('aiworld.town');
  const times = (name: string) => meter.createHistogram('aiworld.frame.' + name, { unit: 'ms' });
  const level = (name: string) => meter.createGauge('aiworld.frame.' + name);
  const interval = times('interval'), simulate = times('simulate'), render = times('render');
  const calls = level('draw_calls'), triangles = level('triangles'), geometries = level('geometries'), textures = level('textures');
  const add = (s: Sample) => {
    if (s.interval) interval.record(s.interval);
    simulate.record(s.simulate);
    render.record(s.render);
    calls.record(s.calls);
    triangles.record(s.triangles);
    geometries.record(s.geometries);
    textures.record(s.textures);
  };
  // Nothing listening is not the player's problem.
  const stop = () => Promise.allSettled([provider.shutdown(), logs.shutdown()]);
  return { add, say, stop };
}
