import { describe, it } from 'mocha';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { buildApp } from '../app.ts';

describe('server', () => {
  it('serves the animal state', async () => {
    mkdirSync(new URL('../../web/dist', import.meta.url), { recursive: true });
    process.env.AI_CONFIG = 'off';
    const app = await buildApp();
    const res = await app.inject('/api/state');
    assert.equal(res.statusCode, 200);
    assert.ok('needs' in res.json());
    await app.close();
  });
});

describe('server ticks', () => {
  const env = ['AI_CONFIG', 'AI_CONFIG_JSON', 'TICK_MS', 'PORT'];
  afterEach(() => { for (const name of env) Reflect.deleteProperty(process.env, name); });
  /** Collects what the server wants run later, instead of waiting for it. */
  const later = () => {
    const due: { run: () => Promise<void>; ms: number }[] = [];
    const next = (n: number) => {
      const found = due[n];
      if (!found) throw new Error('nothing was scheduled');
      return found;
    };
    return { due, next, schedule: (run: () => Promise<void>, ms: number) => { due.push({ run, ms }); return setTimeout(() => undefined, 0); } };
  };

  it('moves the animal one tick at a time', async () => {
    process.env.AI_CONFIG = 'off';
    const clock = later();
    const app = await buildApp(clock.schedule);
    assert.deepEqual((await app.inject('/api/ai')).json(), { enabled: false, providers: [] });
    await clock.next(0).run();
    assert.equal((await app.inject('/api/state')).json<{ tick: number }>().tick, 1 + (await Promise.resolve(0)));
    assert.equal(clock.next(1).ms, 5000);
    await app.close();
    await clock.next(1).run();
    assert.equal(clock.due.length, 2);
  });
  it('asks less often with a model, and carries on when a tick fails', async () => {
    process.env.AI_CONFIG_JSON = JSON.stringify({ providers: [{ name: 'a', baseURL: 'http://localhost:1/v1', model: 'm', inputPerM: 0, outputPerM: 0 }] });
    const clock = later();
    const app = await buildApp(clock.schedule);
    assert.equal((await app.inject('/api/ai')).json<{ providers: unknown[] }>().providers.length, 1);
    await clock.next(0).run();
    assert.equal(clock.next(1).ms, 30_000);
    const { error } = console;
    const said: unknown[] = [];
    console.error = (...a: unknown[]) => { said.push(a[0]); };
    const iso = Object.getOwnPropertyDescriptor(Date.prototype, 'toISOString');
    assert.ok(iso);
    Object.defineProperty(Date.prototype, 'toISOString', { configurable: true, value: () => { throw new Error('clock broke'); } });
    try {
      process.env.TICK_MS = '10';
      await clock.next(1).run();
    } finally {
      Object.defineProperty(Date.prototype, 'toISOString', iso);
      console.error = error;
    }
    assert.deepEqual(said, ['tick failed']);
    assert.equal(clock.next(2).ms, 10);
    await app.close();
  });
  it('listens on the port it is given', async () => {
    process.env.AI_CONFIG = 'off';
    process.env.PORT = '0';
    const { app } = await import('../main.ts');
    assert.ok(app.server.listening);
    await app.close();
  });
});
