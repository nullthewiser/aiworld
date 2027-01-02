// The exact times and sums the router and the mind go by.
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'mocha';
import { createRouter, type Provider } from '../src/router.ts';
import { createMind, habit, prompt, type Observation, type Step } from '../src/mind.ts';
import { mind } from '../../domain/src/index.ts';
import { fakeLlm } from '../../../scripts/fake-llm.mjs';

const open: { close(): void }[] = [];
async function fake(options: Parameters<typeof fakeLlm>[0] = {}) {
  const f = fakeLlm(options);
  open.push(f.server);
  return { url: await f.listen(), seen: f.seen };
}
const provider = (name: string, baseURL: string, extra: Partial<Provider> = {}): Provider =>
  ({ name, baseURL, model: 'm', inputPerM: 1, outputPerM: 1, ...extra });

describe('how long a failing provider is left alone', () => {
  afterEach(() => { for (const s of open.splice(0)) s.close(); });
  const cases = [
    { status: 401, message: 'no', ms: 3_600_000 }, { status: 402, message: 'no', ms: 3_600_000 }, { status: 403, message: 'no', ms: 3_600_000 },
    { status: 400, message: 'insufficient quota', ms: 3_600_000 }, { status: 429, message: 'slow down', ms: 60_000 }, { status: 500, message: 'broken', ms: 30_000 },
  ];
  for (const { status, message, ms } of cases) {
    it(`is ${String(ms / 1000)} seconds after ${String(status)} ${message}`, async () => {
      const bad = await fake({ status, message });
      let now = Date.UTC(2027, 0, 1, 12);
      const router = createRouter({ providers: [provider('a', bad.url)] }, { now: () => new Date(now) });
      await router.ask('1');
      now += ms - 1;
      await router.ask('2');
      assert.equal(bad.seen.length, 1);
      assert.equal(router.status()[0]?.blockedBy, `failed (${String(status)})`);
      now += 1;
      assert.equal(router.status()[0]?.blockedBy, null);
    });
  }
});

describe('what a call costs and who is tried first', () => {
  afterEach(() => { for (const s of open.splice(0)) s.close(); });
  it('multiplies each token count by its own price', async () => {
    const a = await fake();
    const router = createRouter({ providers: [provider('a', a.url, { inputPerM: 2, outputPerM: 5 })] });
    assert.equal((await router.ask('hi'))?.usd, 0.007);
    assert.deepEqual([router.status()[0]?.dayUsd, router.status()[0]?.monthUsd, router.status()[0]?.dayCalls], [0.007, 0.007, 1]);
  });
  it('estimates four characters a token when a provider counts nothing', async () => {
    const a = await fake({ counted: false, reply: '12345' });
    const answer = await createRouter({ providers: [provider('a', a.url)] }).ask('123456789');
    assert.deepEqual([answer?.inputTokens, answer?.outputTokens], [3, 2]);
  });
  it('goes by the total of both prices when asked for the cheapest, otherwise by order', async () => {
    const dear = await fake(), cheap = await fake();
    const providers = [provider('dear', dear.url, { inputPerM: 1, outputPerM: 9 }), provider('cheap', cheap.url, { inputPerM: 4, outputPerM: 4 })];
    assert.equal((await createRouter({ strategy: 'cheapest', providers }).ask('hi'))?.provider, 'cheap');
    assert.equal((await createRouter({ providers }).ask('hi'))?.provider, 'dear');
  });
});

const calm: Observation = { name: 'Willow', species: 'fox', stage: 'baby', needs: { food: 60, energy: 70, joy: 50 }, busyUntil: 0, retired: false };

describe('the edges of a mind', () => {
  function subject(needs: Observation['needs'], perHour = 1) {
    let now = 10_000_000;
    const thinker = createMind({
      world: { observe: () => Promise.resolve({ ...calm, needs }), act: () => Promise.resolve({ busyUntil: now }) },
      clock: { now: () => now, sleep: () => Promise.resolve() }, store: { load: () => [], save: () => undefined },
      think: () => Promise.resolve({ text: 'explore', provider: 'p', inputTokens: 1, outputTokens: 1, usd: 0 }), maxThoughtsPerHour: perHour,
    });
    return { why: async () => (await thinker.step() as Step).why, wait: (ms: number) => { now += ms; } };
  }
  it('thinks at the urgent line and not below it', async () => {
    assert.equal(await subject({ food: mind.urgentBelow, energy: 90, joy: 90 }).why(), 'model');
    assert.equal(await subject({ food: mind.urgentBelow - 1, energy: 90, joy: 90 }).why(), 'urgent');
  });
  it('gets a thought back after exactly an hour', async () => {
    const s = subject(calm.needs);
    assert.equal(await s.why(), 'model');
    s.wait(3_599_999);
    assert.equal(await s.why(), 'ration');
    s.wait(1);
    assert.equal(await s.why(), 'model');
  });
  it('looks after nothing that has reached the line, and the first of equals', () => {
    assert.equal(habit({ food: mind.selfCap, energy: 90, joy: 90 }), 'wait');
    assert.equal(habit({ food: 10, energy: 10, joy: 10 }), 'eat');
  });
  it('recalls only the last five things', () => {
    const text = prompt(calm, Array.from({ length: 7 }, (_, n) => ({ at: n, text: `memory${String(n)}.`, importance: 1 })));
    assert.ok(text.includes('You remember: memory2. memory3. memory4. memory5. memory6.'));
  });
  it('asks for a change only when there is something to change from', () => {
    const did = prompt(calm, [{ at: 0, text: 'I chose to rest.', importance: 1 }]);
    assert.ok(did.includes('I chose to rest. Do something different from what you just did. Reply'));
    assert.ok(prompt(calm, []).includes('You remember: Nothing yet. Reply'));
  });
});
