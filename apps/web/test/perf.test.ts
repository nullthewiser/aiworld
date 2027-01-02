import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, it } from 'mocha';
import * as THREE from 'three';
import { free } from '../src/free.ts';
import { chip, crowd, device, plan, recorder, type Sample } from '../src/perf.ts';
import { exporter } from '../src/otel.ts';
import { session } from '../src/perf-session.ts';

const sample = (interval: number, more: Partial<Sample> = {}): Sample => ({ interval, simulate: 1, render: 2, calls: 10, triangles: 100, geometries: 5, textures: 1, ...more });

describe('performance recording', () => {
  it('sums up frame rate, slow pictures and percentiles', () => {
    const log = recorder();
    log.add(sample(0));
    for (let i = 0; i < 98; i++) log.add(sample(20, { simulate: i }));
    log.add(sample(200, { calls: 40 }));
    const s = log.summary();
    assert.deepEqual([s.frames, s.slow, s.calls, s.triangles], [100, 1, 40, 100]);
    assert.deepEqual(s.interval, { p50: 20, p95: 20, p99: 200, max: 200 });
    assert.equal(s.seconds, 2.2);
    assert.equal(s.fps, 45.8);
    assert.equal(s.simulate.max, 97);
  });
  it('is all zeros before anything is drawn', () => {
    const s = recorder().summary();
    assert.deepEqual([s.frames, s.fps, s.interval.p99, s.calls], [0, 0, 0, 0]);
  });
  it('lets the oldest pictures go', () => {
    const log = recorder(2);
    [1, 2, 3].forEach((n) => { log.add(sample(n)); });
    assert.deepEqual(log.samples().map((s) => s.interval), [2, 3]);
  });
});

describe('performance setup', () => {
  it('describes the machine with what the browser will say', () => {
    const full = device({ navigator: { userAgent: 'x', hardwareConcurrency: 8, deviceMemory: 4 }, devicePixelRatio: 3, innerWidth: 390, innerHeight: 800, performance: { memory: { usedJSHeapSize: 12_400_000 } } }, 'Mali');
    assert.deepEqual(full, { agent: 'x', cores: 8, memoryGb: 4, width: 390, height: 800, pixelRatio: 3, heapMb: 12, gpu: 'Mali' });
    assert.deepEqual(device({}, 'unknown'), { agent: 'unknown', cores: 0, memoryGb: 0, width: 0, height: 0, pixelRatio: 1, heapMb: 0, gpu: 'unknown' });
  });
  it('names the graphics chip only where the browser allows', () => {
    const canvas = (context: unknown) => ({ getContext: () => context }) as unknown as HTMLCanvasElement;
    assert.equal(chip(canvas({ getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 7 }), getParameter: (n: number) => `chip ${n}` })), 'chip 7');
    assert.equal(chip(canvas({ getExtension: () => null })), 'unknown');
    assert.equal(chip(canvas(null)), 'unknown');
  });
  it('is asked for by the address, a benchmark build or the player', () => {
    assert.deepEqual(plan('', undefined, false), { record: false, bench: 0, seconds: 30 });
    assert.equal(plan('', undefined, true).record, true);
    assert.equal(plan('?perf', undefined, false).record, true);
    assert.deepEqual(plan('?bench=10&seconds=5', undefined, false), { record: true, bench: 10, seconds: 5 });
    assert.equal(plan('', '12', false).bench, 12);
    assert.deepEqual(plan('?bench=999&seconds=9999', undefined, false), { record: true, bench: 200, seconds: 600 });
    assert.equal(plan('?bench=-3', undefined, false).record, false);
  });
  it('makes a crowd that moves on each turn', () => {
    const [a, b, , d] = crowd(4, ['pond', 'dam'], 0);
    assert.deepEqual([a?.species, b?.species, d?.species, a?.place, b?.place], ['person', 'robot', 'person', 'pond', 'dam']);
    assert.equal(crowd(1, ['pond', 'dam'], 1)[0]?.place, 'dam');
  });
  it('sends OpenTelemetry metrics with the device they came from', async () => {
    const got: { path?: string; csrf?: string | string[]; body: string }[] = [];
    const server = createServer((req, res) => {
      let body = '';
      req.on('data', (d) => { body += String(d); });
      req.on('end', () => { got.push({ path: req.url, csrf: req.headers['x-csrf'], body }); res.writeHead(200).end('{}'); });
    });
    await new Promise<void>((done) => { server.listen(0, '127.0.0.1', done); });
    const out = exporter(`http://127.0.0.1:${(server.address() as AddressInfo).port}/bff/telemetry`, { gpu: 'Mali', cores: 8 });
    out.add(sample(0));
    out.add(sample(16));
    out.say({ at: '', level: 'warn', event: 'net.lost', text: 'gone', screen: 'world', repeats: 0 });
    await out.stop();
    server.close();
    const to = (path: string) => got.find((g) => g.path === path);
    assert.deepEqual([to('/bff/telemetry/metrics')?.csrf, to('/bff/telemetry/logs')?.csrf], ['1', '1']);
    for (const part of ['aiworld-client', 'session.id', 'device.gpu', 'Mali', 'aiworld.frame.interval', 'aiworld.frame.draw_calls']) assert.ok(to('/bff/telemetry/metrics')?.body.includes(part), part);
    for (const part of ['net.lost', 'gone', 'app.screen', 'WARN']) assert.ok(to('/bff/telemetry/logs')?.body.toUpperCase().includes(part.toUpperCase()), part);
  });
  it('carries on when the numbers are refused', async () => {
    const server = createServer((_req, res) => { res.writeHead(400).end(); });
    await new Promise<void>((done) => { server.listen(0, '127.0.0.1', done); });
    const out = exporter(`http://127.0.0.1:${(server.address() as AddressInfo).port}/bff/telemetry`, {});
    out.add(sample(16));
    await assert.doesNotReject(out.stop());
    server.close();
  });
});

describe('performance session', () => {
  const start = (bench: number) => {
    let time = 1000;
    const lines: string[] = [];
    const sent: Sample[] = [];
    const run = session({ plan: { record: true, bench, seconds: 5 }, machine: {}, gpu: 'Mali', places: ['pond', 'dam'], sink: { add: (s) => sent.push(s), stop: () => Promise.resolve() }, now: () => time, log: (line) => lines.push(line) });
    return { run, lines, sent, wait: (ms: number) => { time += ms; } };
  };

  it('keeps and forwards every picture, and notes how long the first took', () => {
    const { run, sent, wait } = start(0);
    wait(700);
    run.probe(sample(0));
    wait(300);
    run.probe(sample(16));
    const report = run.report();
    assert.deepEqual([report.schema, report.readyMs, report.samples.length, sent.length, report.device.gpu], ['aiworld.perf/1', 700, 2, 2, 'Mali']);
    assert.equal(report.takenAt, '1970-01-01T00:00:02.000Z');
  });
  it('ends a benchmark with one line for the logs, without every picture', () => {
    const { run, lines } = start(3);
    assert.equal(run.characters(0).length, 3);
    run.finish();
    assert.equal(lines.length, 1);
    const line = String(lines[0]);
    assert.ok(line.startsWith('AIWORLD_PERF {'));
    const result = JSON.parse(line.slice('AIWORLD_PERF '.length)) as { bench: number; readyMs: number; samples?: unknown };
    assert.deepEqual([result.bench, result.readyMs, result.samples], [3, 0, undefined]);
  });
  it('works without anywhere to send to', () => {
    const run = session({ plan: { record: true, bench: 0, seconds: 5 }, machine: {}, gpu: 'x', places: [], now: () => 0, log: () => undefined });
    run.probe(sample(16));
    assert.equal(run.report().samples.length, 1);
  });
});

describe('freeing and crowds', () => {
  it('frees pictures along with their materials, and manages without any', () => {
    const map = new THREE.Texture();
    let freed = 0;
    map.addEventListener('dispose', () => { freed++; });
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map })), new THREE.Mesh(new THREE.BoxGeometry(), [new THREE.MeshStandardMaterial(), new THREE.ShaderMaterial()]));
    free(root);
    assert.equal(freed, 1);
  });
  it('walks a crowd nowhere when there are no places', () => {
    assert.deepEqual(crowd(1, [], 0), [{ id: 'bench0', species: 'person', place: undefined }]);
  });
});
