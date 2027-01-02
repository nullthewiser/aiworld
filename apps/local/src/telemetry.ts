// Performance numbers on this computer: kept in a file for bug reports, and passed on only if a collector is named.
import { appendFileSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';

const LARGEST = 5 * 1024 * 1024;

const size = (file: string) => statSync(file, { throwIfNoEntry: false })?.size ?? 0;

export function telemetry(data: string, collector: string | undefined, fetch: typeof globalThis.fetch, limit = LARGEST) {
  const file = join(data, 'performance.jsonl');
  /** One line of OTLP JSON for each batch; the last full file is kept beside it. */
  const take = async (signal: 'metrics' | 'logs', batch: object) => {
    const line = JSON.stringify(batch) + '\n';
    if (size(file) + line.length > limit && size(file)) renameSync(file, file + '.1');
    appendFileSync(file, line);
    if (!collector) return;
    // A collector that is not there is no reason to fail the game.
    await fetch(`${collector.replace(/\/$/, '')}/v1/${signal}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: line, signal: AbortSignal.timeout(3000) }).catch(() => undefined);
  };
  const where = () => size(file) ? `${file} (${Math.ceil(size(file) / 1024)} KB)` : 'none';
  return { take, where };
}
