import { describe, it, afterEach } from 'mocha';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRouter, type Provider } from '../src/router.ts';
import { decide } from '../src/decide.ts';
import { newState } from '../../core/src/world.ts';
import { fakeLlm } from '../../../scripts/fake-llm.mjs';

const open: { close(): void }[] = [];
async function fake(options = {}) {
  const f = fakeLlm(options);
  open.push(f.server);
  return { url: await f.listen(), seen: f.seen };
}
const provider = (name: string, baseURL: string, extra: Partial<Provider> = {}): Provider =>
  ({ name, baseURL, model: 'm', inputPerM: 1, outputPerM: 1, ...extra });

describe('ai router', () => {
  afterEach(() => { for (const s of open.splice(0)) s.close(); });

  it('fails over on a billing error and then skips that account', async () => {
    const broke = await fake({ status: 402 });
    const good = await fake();
    const router = createRouter({ providers: [provider('a', broke.url), provider('b', good.url)] });
    assert.equal((await router.ask('hi'))?.provider, 'b');
    assert.equal((await router.ask('hi'))?.provider, 'b');
    assert.equal(broke.seen.length, 1);
  });

  it('moves on at a provider budget and stops paid calls at the total budget', async () => {
    const a = await fake(), b = await fake();
    const router = createRouter({
      budget: { dailyUsd: 0.004 },
      providers: [provider('a', a.url, { dailyUsd: 0.002 }), provider('b', b.url)],
    });
    assert.equal((await router.ask('1'))?.provider, 'a');
    assert.equal((await router.ask('2'))?.provider, 'b');
    assert.equal(await router.ask('3'), null);
  });

  it('remembers spend after a restart', async () => {
    const a = await fake();
    const usageFile = join(mkdtempSync(join(tmpdir(), 'ai-')), 'usage.json');
    const config = { providers: [provider('a', a.url, { dailyCalls: 1 })] };
    await createRouter(config, { usageFile }).ask('1');
    assert.equal(await createRouter(config, { usageFile }).ask('2'), null);
  });

  it('sends the key from the environment and never reports it', async () => {
    const a = await fake();
    process.env.TEST_KEY = 'secret-value';
    const router = createRouter({ providers: [provider('a', a.url, { apiKeyEnv: 'TEST_KEY' })] });
    await router.ask('hi');
    assert.equal(a.seen[0]?.auth, 'Bearer secret-value');
    assert.ok(!JSON.stringify(router.status()).includes('secret-value'));
    delete process.env.TEST_KEY;
  });

  it('lets the model pick, and falls back to rules', async () => {
    const a = await fake({ reply: '<think>eat?</think> Build.' });
    const profile = { name: 'T', species: 'beaver', likes: { eat: 1, sleep: 1, swim: 1, build: 1 } };
    const router = createRouter({ providers: [provider('a', a.url)] });
    assert.deepEqual(await decide(router, newState(), profile), { action: 'build', by: 'a' });
    assert.equal((await decide(null, newState(), profile)).by, 'rules');
  });
});

describe('ai router options', () => {
  it('takes a key from the caller and names the reply limit as the provider wants', async () => {
    const a = await fake();
    const router = createRouter({ providers: [provider('a', a.url, { tokenField: 'max_completion_tokens' })] }, { key: () => 'held' });
    await router.ask('hi');
    const [sent] = a.seen;
    assert.ok(sent);
    const body = sent.body;
    assert.equal(sent.auth, 'Bearer held');
    assert.equal(body.max_completion_tokens, 500);
    assert.ok(!('max_tokens' in body));
    for (const s of open.splice(0)) s.close();
  });
});
