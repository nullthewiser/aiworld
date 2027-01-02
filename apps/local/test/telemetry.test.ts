import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startLocal } from '../src/start.ts';
import { telemetry } from '../src/telemetry.ts';

const folder = () => mkdtempSync(join(tmpdir(), 'telemetry-'));
const read = (file: string) => readFileSync(file, 'utf8');

describe('performance file', () => {
  it('keeps each batch, sends nothing anywhere by default, and says where it is', async () => {
    const data = folder();
    const kept = telemetry(data, undefined, () => Promise.reject(new Error('must not be called')));
    assert.equal(kept.where(), 'none');
    await kept.take('metrics', { a: 1 });
    await kept.take('metrics', { a: 2 });
    assert.equal(read(join(data, 'performance.jsonl')), '{"a":1}\n{"a":2}\n');
    assert.equal(kept.where(), `${join(data, 'performance.jsonl')} (1 KB)`);
  });
  it('starts a new file when full, keeping the one before', async () => {
    const data = folder();
    const kept = telemetry(data, undefined, fetch, 16);
    for (const a of [1, 2, 3]) await kept.take('metrics', { a });
    assert.equal(read(join(data, 'performance.jsonl')), '{"a":3}\n');
    assert.equal(read(join(data, 'performance.jsonl.1')), '{"a":1}\n{"a":2}\n');
  });
  it('passes batches to a named collector, and carries on when it is away', async () => {
    const calls: [string, unknown][] = [];
    const kept = telemetry(folder(), 'http://127.0.0.1:4318/', ((url: string, options: RequestInit) => {
      calls.push([url, options.body]);
      return Promise.reject(new Error('away'));
    }) as typeof fetch);
    await kept.take('metrics', { a: 1 });
    assert.deepEqual(calls, [['http://127.0.0.1:4318/v1/metrics', '{"a":1}\n']]);
  });
  it('takes numbers from the window only, and mentions the file in diagnostics', async () => {
    const data = folder();
    const running = await startLocal({ data, web: folder(), env: {}, port: 0, log: () => undefined, send: () => ({ code: 503, body: '' }), fetch: () => Promise.reject(new Error('no server')) });
    const headers = { cookie: `aiworld_local=${running.token}`, 'X-CSRF': '1', 'Content-Type': 'application/json' };
    assert.equal((await fetch(running.url + 'bff/telemetry/metrics', { method: 'POST', body: '{}' })).status, 401);
    assert.equal(existsSync(join(data, 'performance.jsonl')), false);
    const reply = await fetch(running.url + 'bff/telemetry/logs', { method: 'POST', headers, body: '{"resourceMetrics":[]}' });
    assert.deepEqual([reply.status, await reply.json()], [200, {}]);
    // An empty request is kept as an empty batch rather than refused.
    await fetch(running.url + 'bff/telemetry/metrics', { method: 'POST', headers: { cookie: headers.cookie, 'X-CSRF': '1' } });
    assert.ok(read(join(data, 'performance.jsonl')).endsWith('\n{}\n'));
    assert.equal((await fetch(running.url + 'bff/telemetry/other', { method: 'POST', headers, body: '{}' })).status, 404);
    const { text } = (await (await fetch(running.url + 'bff/diagnostics', { headers })).json()) as { text: string };
    assert.ok(text.includes(`Performance file: ${join(data, 'performance.jsonl')}`), text);
    await running.stop();
  });
});
