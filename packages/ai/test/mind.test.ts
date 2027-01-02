import { describe, it } from 'mocha';
import assert from 'node:assert/strict';
import { DOINGS } from '../../domain/src/mind.ts';
import type { Harness, View } from '../src/harness.ts';
import { createPet, mind, liveOn } from '../../domain/src/index.ts';
import { createMind, habit, prompt, type Clock, type Observation, type Step, type World } from '../src/mind.ts';
import { recall, remember, sizeOf, type Memory } from '../src/memory.ts';
import { simulate } from '../src/simulate.ts';
import { serverWorld } from '../src/worlds.ts';
import type { Answer } from '../src/router.ts';

const give = <T>(value: T) => () => Promise.resolve(value);
const answer = (text: string): Answer => ({ text, provider: 'p', inputTokens: 10, outputTokens: 1, usd: 0.5 });
const calm: Observation = { name: 'Willow', species: 'fox', stage: 'baby', needs: { food: 60, energy: 70, joy: 50 }, busyUntil: 0, retired: false };

function setup(seen: Partial<Observation> = {}, reply: () => Promise<Answer | null> = give(answer('explore')), thoughts?: number) {
  let now = 10_000_000;
  const slept: number[] = [], acted: string[] = [], prompts: string[] = [];
  let saved: Memory[] = [];
  const clock: Clock = { now: () => now, sleep: (ms) => { slept.push(ms); now += ms; return Promise.resolve(); } };
  const world: World = {
    observe: () => Promise.resolve({ ...calm, ...seen }),
    act: (doing) => { acted.push(doing); return Promise.resolve({ busyUntil: now + mind.actions[doing].seconds * 1000 }); },
  };
  const subject = createMind({ world, clock, store: { load: () => saved, save: (e) => { saved = e; } }, maxThoughtsPerHour: thoughts,
    think: (text) => { prompts.push(text); return reply(); } });
  return { subject, slept, acted, prompts, saved: () => saved, clock };
}

describe('places they know', () => {
  const seen = { name: 'Bo', species: 'otter', stage: 'adult', needs: { food: 50, energy: 50, joy: 50 }, busyUntil: 0, retired: false };
  it('are mentioned only once they have become familiar', () => {
    assert.match(prompt({ ...seen, familiar: { pond: 2, dam: 0 } }, []), /know these places well and do better there: pond\./);
    assert.doesNotMatch(prompt({ ...seen, familiar: { dam: 0 } }, []), /know these places/);
  });
});

describe('a mind', () => {
  it('lets the model choose, waits as long as the action takes, and remembers it', async () => {
    const s = setup();
    const step = await s.subject.step() as Step;
    assert.equal(step.why, 'model');
    assert.deepEqual(s.acted, ['explore']);
    assert.deepEqual(s.slept, [mind.actions.explore.seconds * 1000]);
    await s.subject.step();
    assert.ok(s.prompts[1]?.includes('I chose to explore.'));
    assert.equal(s.saved().length, 2);
  });

  it('looks after a pressing need without asking the model', async () => {
    const s = setup({ needs: { food: 10, energy: 70, joy: 50 } });
    assert.equal((await s.subject.step() as Step).why, 'urgent');
    assert.deepEqual(s.acted, ['eat']);
    assert.equal(s.prompts.length, 0);
  });

  it('carries on by habit when the ration is used up or the model does not answer', async () => {
    const rationed = setup({}, undefined, 1);
    await rationed.subject.step();
    assert.equal((await rationed.subject.step() as Step).why, 'ration');
    assert.equal((await setup({}, give(null)).subject.step() as Step).why, 'no answer');
    assert.equal((await setup({}, give(answer('fly'))).subject.step() as Step).doing, 'play');
    assert.equal(habit({ food: 90, energy: 90, joy: 90 }), 'wait');
  });

  it('waits out an action already running', async () => {
    const s = setup({ busyUntil: 10_005_000 });
    assert.equal(await s.subject.step(), undefined);
    assert.deepEqual(s.slept, [5000]);
    assert.deepEqual(s.acted, []);
  });

  it('stops at retirement and backs off after failures', async () => {
    assert.equal(await setup({ retired: true }).subject.step(), 'retired');
    await setup({ retired: true }).subject.live(() => { assert.fail('nothing to report'); }, () => false);
    let failures = 0;
    const s = setup({}, () => Promise.reject(new Error('down')));
    await s.subject.live((seen) => { assert.ok(seen instanceof Error); failures++; }, () => failures === 3);
    const first = mind.retrySeconds.first * 1000;
    assert.deepEqual(s.slept, [first, first * 2, first * 4]);
  });
});

describe('what a guardian teaches', () => {
  it('goes into the prompt, within a limit', () => {
    assert.ok(prompt(calm, [], 'You love ponds.').startsWith('Your guardian taught you: You love ponds.'));
    assert.ok(prompt(calm, [], 'x'.repeat(10_000)).length < 4500);
    assert.ok(prompt(calm, []).startsWith('You are Willow'));
  });
});

describe('memory', () => {
  const limit = { bytes: 200, halfLifeHours: 24 };
  it('stays within its allowance, forgetting what matters least', () => {
    let kept: Memory[] = [{ at: 0, text: 'my first day', importance: 9 }];
    for (let at = 1; at <= 20; at++) kept = remember(kept, { at, text: `nap ${at}`, importance: 0 }, limit);
    assert.ok(sizeOf(kept) <= limit.bytes);
    assert.equal(kept[0]?.text, 'my first day');
    assert.equal(kept.at(-1)?.text, 'nap 20');
  });
});

describe('a life of its own', () => {
  const pet = () => createPet('id', 'Willow', 'ann', 0);
  it('keeps them going without counting as care', () => {
    const p = pet();
    liveOn(p, 'ann', 'eat', 0);
    assert.equal(p.needs.food, 70, 'nothing is earned yet');
    assert.equal(p.guardians[0]?.days.length, 0);
    assert.throws(() => { liveOn(p, 'ann', 'rest', 1); }, { message: 'still busy' });
    p.needs.food = 95;
    liveOn(p, 'ann', 'eat', 3_600_000);
    assert.ok(p.needs.food > mind.selfCap);
  });
  it('is only for guardians and listed actions', () => {
    assert.throws(() => { liveOn(pet(), 'bo', 'eat', 0); }, { message: 'you are not a guardian' });
    assert.throws(() => { liveOn(pet(), 'ann', 'toString', 0); }, { message: 'unknown action' });
    assert.throws(() => { liveOn(pet(), 'ann', 'eat', 1e12); }, { message: /retired/ });
  });
});

describe('simulation', () => {
  it('measures a day, with the pace set by answer and action time', async () => {
    const run = (latencySeconds: number) => simulate({ hours: 24, start: 1_000_000, think: give(answer('explore')), latency: async (call) => [await call(), latencySeconds] });
    const quick = await run(1), slow = await run(600);
    assert.ok(quick.actions > slow.actions);
    assert.equal(quick.inputTokens, quick.thoughts * 10);
    assert.ok(quick.memories > 0 && quick.memoryBytes <= mind.memoryBytes);
  });
});

describe('a character on a server', () => {
  const pet = { id: 'p1', name: 'Willow', species: 'fox', stage: 'baby', needs: calm.needs, retired: false };
  function server(statuses: number[] = [], pets = [pet], view: object = pet) {
    const calls: string[] = [];
    const sent: unknown[] = [];
    const fake = ((url: string, init: RequestInit) => {
      const name = url.split('/').at(-1) ?? '';
      calls.push(name);
      if (name === 'pet_live') sent.push(JSON.parse(init.body as string));
      if (name === 'token') return Promise.resolve(new Response(JSON.stringify({ access_token: 't' }), { status: statuses.shift() ?? 200 }));
      if (name === 'me') return Promise.resolve(Response.json({ pets }));
      const body = name === 'pet_live' ? { ...view, busyUntil: 5, ...(JSON.parse(init.body as string) as object) } : view;
      return Promise.resolve(new Response(JSON.stringify(body), { status: statuses.shift() ?? 200 }));
    }) as typeof fetch;
    return { calls, sent, world: serverWorld({ url: 'http://s', id: 'k', secret: 's', fetch: fake }) };
  }

  it('signs in with the key, finds the character and acts', async () => {
    const s = server();
    assert.equal((await s.world.observe()).name, 'Willow');
    assert.deepEqual(await s.world.act('eat'), { busyUntil: 5 });
    assert.deepEqual(s.calls, ['token', 'me', 'pet_get', 'pet_live']);
    assert.deepEqual(await s.world.act('eat', answer('eat')), { busyUntil: 5 });
    assert.deepEqual(s.sent.at(-1), { petId: 'p1', doing: 'eat', used: { inputTokens: 10, outputTokens: 1 } });
  });

  it('signs in again when the token has expired, and gives up on other refusals', async () => {
    const s = server([200, 401, 200, 200]);
    await s.world.observe();
    assert.equal(s.calls.filter((c) => c === 'token').length, 2);
    await assert.rejects(server([401]).world.observe(), /API key was not accepted/);
    await assert.rejects(server([200, 500]).world.observe(), /pet_get was refused/);
    await assert.rejects(server([], []).world.observe(), /create a character/);
    await assert.rejects(server([], [pet], { ...pet, needs: undefined }).world.observe(), /only a guardian/);
  });
});

describe('what a character senses and was set to', () => {
  const seen: Observation = { name: 'Willow', species: 'otter', stage: 'baby', needs: { food: 60, energy: 60, joy: 60 }, busyUntil: 0, retired: false, at: 'lodge',
    pace: { thoughtsPerHour: 0, memoryBytes: 4096, notes: 'Hum when happy.' } };

  it('tells the model where it is, what is where, how far, and what the guardians taught', () => {
    const text = prompt(seen, [], 'From a file.');
    assert.match(text, /Hum when happy\.\nFrom a file\./);
    assert.match(text, /You are at the lodge\. Places: grove \(4 min, to eat\)/);
  });

  it('follows the pace chosen in the app unless the runner was told otherwise', async () => {
    const run = async (maxThoughtsPerHour?: number) => {
      const used: unknown[] = [];
      const world: World = { observe: give(seen), act: (_, answered) => { used.push(answered); return Promise.resolve({ busyUntil: 0 }); } };
      const clock: Clock = { now: () => 0, sleep: () => Promise.resolve() };
      const mindOf = createMind({ world, clock, store: { load: () => [], save: () => undefined }, think: give(answer('play')), maxThoughtsPerHour });
      const step = await mindOf.step();
      return { why: (step as Step).why, used: used[0] };
    };
    assert.deepEqual(await run(), { why: 'ration', used: undefined });
    assert.deepEqual(await run(5), { why: 'model', used: answer('play') });
  });
});

describe('what else a character notices', () => {
  const seen: Observation = { name: 'Willow', species: 'fox', stage: 'child', needs: { food: 80, energy: 80, joy: 80 }, busyUntil: 0, retired: false };
  it('puts weather, others and your words in front of the model, and nothing when there is none', () => {
    const text = prompt({ ...seen, weather: 'snow, -12 degrees Celsius', nearby: [{ name: 'Moss', at: 'pond' }, { name: 'Fern' }], heard: ['come "home"'] }, []);
    assert.ok(text.includes('The weather is snow, -12 degrees Celsius.'));
    assert.ok(text.includes('Others you know: Moss is at the pond, Fern.'));
    assert.ok(text.includes('Your guardian said to you lately: "come \\"home\\""'));
    for (const label of ['The weather', 'Others you know', 'said to you']) assert.ok(!prompt(seen, []).includes(label));
  });
});

describe('what a guardian set down', () => {
  it('is followed before the model is asked', async () => {
    const t = setup({ routine: 'rest' });
    const step = await t.subject.step();
    assert.equal((step as Step).why, 'routine');
    assert.equal((step as Step).doing, 'rest');
    assert.deepEqual(t.prompts, []);
  });
  it('includes the limits they were told', () => {
    assert.match(prompt({ ...calm, told: ['You are not to swim.'] }, []), /You are not to swim\./);
  });
  it('brings an older memory to mind when it is about the same thing', () => {
    const memories = ['The dam leaked.', 'I ate.', 'I slept.', 'I played.', 'I swam.'].map((text, at) => ({ at, text, importance: 1 }));
    assert.deepEqual(recall([...memories, { at: 9, text: 'I sang.', importance: 1 }], 'dam').map((m) => m.text), ['The dam leaked.', 'I slept.', 'I played.', 'I swam.', 'I sang.']);
  });
});

describe('a harness of your own', () => {
  const seen = { ...calm, needs: { food: 60, energy: 70, joy: 50 } };
  const run = async (harness?: Harness) => {
    const world: World = { observe: give(seen), act: () => Promise.resolve({ busyUntil: 0 }) };
    const clock: Clock = { now: () => 0, sleep: () => Promise.resolve() };
    const store = { load: () => [{ at: 0, text: 'I chose to eat.', importance: 1 }], save: () => undefined };
    return await createMind({ world, clock, store, ...(harness ? { harness } : {}), maxThoughtsPerHour: 5 }).step() as Step;
  };

  it('is told what it sees, may do, remembers and may spend, and is listened to', async () => {
    const views: View[] = [];
    const step = await run({ choose: (view) => { views.push(JSON.parse(JSON.stringify(view)) as View); return Promise.resolve(answer('explore')); } });
    assert.deepEqual([step.doing, step.why], ['explore', 'model']);
    // As it would be sent: what was asked for is written out.
    assert.deepEqual(views, [{ see: seen, may: DOINGS, remember: ['I chose to eat.'], spend: { thoughtsLeft: 5 } }]);
  });

  it('is not needed for the character to carry on by habit', async () => {
    assert.equal((await run()).why, 'no answer');
  });
});

describe('a full memory', () => {
  const old = { at: 0, text: 'I saw the dam.', importance: 0 };
  const turn = async (memoryBytes: number, archived?: Memory[]) => {
    let saved: Memory[] = [old];
    const world: World = { observe: give(calm), act: () => Promise.resolve({ busyUntil: 0 }) };
    const clock: Clock = { now: () => 5, sleep: () => Promise.resolve() };
    const archive = archived && ((gone: Memory[]) => { archived.push(...gone); });
    await createMind({ world, clock, store: { load: () => saved, save: (e) => { saved = e; }, ...(archive ? { archive } : {}) }, think: give(answer('play')), memoryBytes }).step();
    return saved;
  };

  it('puts away what no longer fits, when there is somewhere to put it', async () => {
    const archived: Memory[] = [];
    const saved = await turn(60, archived);
    assert.deepEqual([saved.map((m) => m.text), archived], [['I chose to play.'], [old]]);
  });

  it('puts nothing away while everything fits, and forgets quietly with nowhere to put it', async () => {
    const archived: Memory[] = [];
    assert.equal((await turn(10_000, archived)).length, 2);
    assert.deepEqual(archived, []);
    assert.equal((await turn(60)).length, 1);
  });
});
