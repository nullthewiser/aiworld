import { describe, it, afterEach } from 'mocha';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRouter, validate, type AiConfig } from '../src/router.ts';
import { routerFromEnv } from '../src/config.ts';
import { decide, pickWord } from '../src/decide.ts';
import { remember } from '../src/memory.ts';
import { simulate } from '../src/simulate.ts';
import { serverWorld } from '../src/worlds.ts';
import { newState } from '../../core/src/world.ts';
import { fake, provider } from './fakes.ts';

const profile = { name: 'T', species: 'beaver', likes: { eat: 1, sleep: 1, swim: 1, build: 1 } };
const usageFile = () => join(mkdtempSync(join(tmpdir(), 'ai-')), 'usage.json');


describe('ai settings', () => {
  const names = ['AI_CONFIG', 'AI_CONFIG_JSON', 'AI_USAGE_FILE'] as const;
  const before = names.map((n) => process.env[n]);
  afterEach(() => { names.forEach((n, i) => { const v = before[i]; if (v === undefined) Reflect.deleteProperty(process.env, n); else process.env[n] = v; }); });

  it('are checked', () => {
    assert.throws(() => validate({} as AiConfig), /at least one/);
    assert.throws(() => validate({ providers: [] }), /at least one/);
    assert.throws(() => validate({ providers: [provider('')] }), /needs name/);
    assert.throws(() => validate({ providers: [provider('a'), provider('a')] }), /duplicate/);
    assert.throws(() => validate({ providers: [provider('a', 'u', { outputPerM: -1 })] }), /outputPerM/);
  });
  it('come from the environment or a file, or not at all', () => {
    const config = JSON.stringify({ providers: [provider('a')] });
    const file = join(mkdtempSync(join(tmpdir(), 'ai-')), 'ai.json');
    writeFileSync(file, config);
    process.env.AI_CONFIG_JSON = config;
    assert.ok(routerFromEnv());
    process.env.AI_CONFIG_JSON = '';
    process.env.AI_CONFIG = file;
    assert.ok(routerFromEnv());
    Reflect.deleteProperty(process.env, 'AI_CONFIG');
    process.env.AI_USAGE_FILE = usageFile();
    routerFromEnv(); // whatever ai.config.json is or is not there
    process.env.AI_CONFIG = 'off';
    assert.equal(routerFromEnv(), null);
    process.env.AI_CONFIG = join(tmpdir(), 'no-such-ai.json');
    assert.throws(() => routerFromEnv(), { code: 'ENOENT' });
  });
});

describe('budgets and failures', () => {
  it('resets by day and month, and caps by month', async () => {
    const a = await fake();
    let today = new Date('2027-01-31T12:00:00Z');
    const router = createRouter({ providers: [provider('a', a.url, { monthlyUsd: 0.002 })] }, { now: () => today });
    assert.ok(await router.ask('1'));
    assert.equal(await router.ask('2'), null);
    assert.equal(router.status()[0]?.blockedBy, 'monthly budget reached');
    today = new Date('2027-02-01T12:00:00Z');
    assert.ok(await router.ask('3'));
  });
  it('caps paid providers together for the month, never free ones', async () => {
    const a = await fake(), free = await fake({ counted: false });
    const router = createRouter({ strategy: 'cheapest', budget: { monthlyUsd: 0.001 },
      providers: [provider('a', a.url), provider('free', free.url, { inputPerM: 0, outputPerM: 0 })] });
    const first = await router.ask('hello');
    assert.equal(first?.provider, 'free');
    assert.ok(first.inputTokens > 0 && first.outputTokens > 0, 'estimated when the provider does not say');
    const paid = createRouter({ budget: { monthlyUsd: 0.001 }, providers: [provider('a', a.url)] });
    assert.ok(await paid.ask('1'));
    assert.equal(paid.status()[0]?.blockedBy, 'total monthly budget reached');
  });
  it('waits longer after refusals than after being busy or unreachable', async () => {
    for (const options of [{ status: 403 }, { status: 500, message: 'over quota' }, { status: 429, message: 'busy' }]) {
      const a = await fake(options);
      const router = createRouter({ providers: [provider('a', a.url)] });
      assert.equal(await router.ask('hi'), null);
      assert.equal(router.status()[0]?.blockedBy, `failed (${options.status})`);
    }
    const gone = createRouter({ providers: [provider('a')] });
    assert.equal(await gone.ask('hi'), null);
    assert.equal(gone.status()[0]?.blockedBy, 'failed (no response)');
  });
  it('names the missing key, not its value', () => {
    const router = createRouter({ providers: [provider('a', 'u', { apiKeyEnv: 'NOT_SET_ANYWHERE' })] });
    assert.equal(router.status()[0]?.blockedBy, 'NOT_SET_ANYWHERE is not set');
  });
  it('refuses to start over a damaged spend file', () => {
    const file = usageFile();
    writeFileSync(file, '{ damaged');
    assert.throws(() => createRouter({ providers: [provider('a')] }, { usageFile: file }), SyntaxError);
  });
});

describe('deciding', () => {
  it('ignores a reply with no words', () => { assert.equal(pickWord('123 !!', ['eat']), undefined); });
  it('uses rules when a need is low, the model is silent or answers nonsense', async () => {
    const a = await fake({ reply: 'purple' });
    const router = createRouter({ providers: [provider('a', a.url)] });
    assert.equal((await decide(router, newState(), profile)).by, 'rules');
    assert.equal((await decide(router, { ...newState(), needs: { food: 5, energy: 50, joy: 50 } }, profile)).by, 'rules');
    assert.equal((await decide(createRouter({ providers: [provider('a')] }), newState(), profile)).by, 'rules');
  });
  it('forgets until the memory fits', () => {
    let kept = remember([], { at: 0, text: 'a'.repeat(50), importance: 1 }, { bytes: 10, halfLifeHours: 1 });
    assert.deepEqual(kept, []);
    kept = remember(kept, { at: 1, text: 'b', importance: 1 }, { bytes: 1000, halfLifeHours: 1 });
    assert.equal(kept.length, 1);
  });
});

describe('simulation edges', () => {
  const instant = async <T>(run: () => Promise<T>): Promise<[T, number]> => [await run(), 0];
  it('runs without a single thought', async () => {
    const report = await simulate({ hours: 1, maxThoughtsPerHour: 0, think: () => Promise.resolve(null), latency: instant });
    assert.deepEqual([report.thoughts, report.meanAnswerSeconds, report.inputTokens], [0, 0, 0]);
  });
  it('stops on an error rather than hiding it', async () => {
    await assert.rejects(simulate({ hours: 1, think: () => Promise.reject(new Error('broken model')), latency: instant }), /broken model/);
  });
});

describe('a server by API key', () => {
  it('says when the guardian’s own harness decided', async () => {
    const bodies: string[] = [];
    const fetch = ((url: string, init: RequestInit) => {
      if (url.endsWith('pet_live')) bodies.push(init.body as string);
      return Promise.resolve(Response.json(url.endsWith('token') ? { access_token: 't' } : { busyUntil: 1 }));
    }) as unknown as typeof globalThis.fetch;
    const world = serverWorld({ url: 'http://town', id: 'i', secret: 's', petId: 'p', fetch });
    const answered = { text: 'rest', provider: 'harness', inputTokens: 1, outputTokens: 2, usd: 0 };
    await world.act('rest', answered);
    assert.deepEqual(JSON.parse(bodies[0] ?? '{}'), { petId: 'p', doing: 'rest', used: { inputTokens: 1, outputTokens: 2, harness: 'own' } });
  });

  it('uses the real network by default and copes with an idle character', async () => {
    const realFetch = globalThis.fetch;
    const answer = (url: string) => {
      if (url.endsWith('token')) return { access_token: 't' };
      return url.endsWith('/me') ? { pets: [{ id: 'p' }] } : { name: 'W', needs: {} };
    };
    globalThis.fetch = ((url: string) => Promise.resolve(new Response(JSON.stringify(answer(url))))) as typeof fetch;
    try {
      const world = serverWorld({ url: 'http://town', id: 'i', secret: 's' });
      assert.equal((await world.observe()).busyUntil, 0);
      assert.equal((await world.act('rest')).busyUntil, 0);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
