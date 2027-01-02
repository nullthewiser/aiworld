import { describe, it } from 'mocha';
import assert from 'node:assert/strict';
import { DAY, around, createPet, defaultPace, liveOn, mind, advance, setPace, stopDoing, tally, travelSeconds } from '../src/index.ts';

const pet = () => createPet('p', 'Willow', 'ann', 0);

describe('living in the town', () => {
  it('takes longer the farther they go, and no time to stay put', () => {
    assert.equal(travelSeconds('lodge', 'lodge'), 0);
    assert.equal(travelSeconds('lodge', 'grove'), 16 * mind.travelSecondsPerUnit);
    assert.ok(travelSeconds('lodge', 'pond') > travelSeconds('lodge', 'grove'));
    assert.equal(travelSeconds(undefined, 'pond'), 0);
    assert.equal(travelSeconds('pond', 'nowhere'), 0);
  });

  it('adds the journey to how long the action takes', () => {
    const p = pet();
    liveOn(p, 'ann', 'eat', 0);
    assert.equal(p.at, 'grove');
    assert.equal(p.busyUntil, mind.actions.eat.seconds * 1000);
    liveOn(p, 'ann', 'rest', DAY);
    assert.equal(p.at, 'lodge');
    assert.equal(p.busyUntil, DAY + (travelSeconds('grove', 'lodge') + mind.actions.rest.seconds) * 1000);
    liveOn(p, 'ann', 'wait', 2 * DAY);
    assert.equal(p.at, 'lodge');
    assert.equal(p.busyUntil, 2 * DAY + mind.actions.wait.seconds * 1000);
  });

  it('can be sensed from where they are', () => {
    const near = around('lodge');
    assert.deepEqual(near.map((p) => p.name), ['grove', 'pond', 'dam']);
    assert.deepEqual(near[0], { name: 'grove', minutes: 4, goodFor: ['eat'] });
    assert.equal(around(undefined).length, 4);
  });
});

const SECOND = 1000;
const eatFor = mind.actions.eat.seconds * SECOND;

const hungry = () => {
  const p = pet();
  p.needs = { food: 50, energy: 50, joy: 50 };
  return p;
};

describe('stopping part-way', () => {
  it('pays nothing at the start, and all of it once at the end', () => {
    const p = hungry();
    liveOn(p, 'ann', 'eat', 0);
    assert.equal(p.needs.food, 50);
    advance(p, eatFor - 1);
    assert.equal(p.needs.food, 50);
    advance(p, eatFor);
    advance(p, eatFor + 1);
    assert.equal(p.needs.food, 50 + mind.actions.eat.needs.food);
    assert.throws(() => { stopDoing(p, 'ann', eatFor + 2); }, { message: 'nothing to stop' });
  });

  it('keeps the share the time earned, and leaves them free', () => {
    const p = hungry();
    liveOn(p, 'ann', 'eat', 0);
    stopDoing(p, 'ann', eatFor / 3);
    assert.equal(p.needs.food, 55);
    assert.deepEqual([p.doing, p.busyUntil, p.activity, p.at], [undefined, undefined, undefined, 'grove']);
    liveOn(p, 'ann', 'wait', eatFor / 3);
  });

  it('turns back with nothing when stopped on the way, and does not count the journey', () => {
    const p = hungry();
    p.at = 'grove';
    const journey = travelSeconds('grove', 'lodge') * SECOND;
    liveOn(p, 'ann', 'rest', 0);
    stopDoing(p, 'ann', journey - 1);
    assert.deepEqual([p.at, p.needs.energy], ['grove', 50]);
    liveOn(p, 'ann', 'rest', journey);
    stopDoing(p, 'ann', 2 * journey + (mind.actions.rest.seconds * SECOND) / 2);
    assert.deepEqual([p.at, p.needs.energy], ['lodge', 50 + mind.actions.rest.needs.energy / 2]);
  });

});

describe('what stopping costs and caps', () => {
  it('never pays more for stopping and starting again than for finishing', () => {
    const p = hungry();
    p.at = 'grove';
    for (let i = 0; i < 30; i++) {
      liveOn(p, 'ann', 'eat', i * 10 * SECOND);
      stopDoing(p, 'ann', (i + 1) * 10 * SECOND);
    }
    assert.ok(p.needs.food <= 50 + mind.actions.eat.needs.food);
  });

  it('charges at least a whole point for a cost once any work was done', () => {
    const p = hungry();
    p.at = 'dam';
    liveOn(p, 'ann', 'explore', 0);
    stopDoing(p, 'ann', 1);
    assert.deepEqual(p.needs, { food: 49, energy: 49, joy: 50 });
  });

  it('keeps to the cap, and leaves what a guardian gave above it', () => {
    const p = hungry();
    p.needs.food = mind.selfCap - 1;
    liveOn(p, 'ann', 'eat', 0);
    stopDoing(p, 'ann', eatFor / 2);
    assert.equal(p.needs.food, mind.selfCap);
    p.needs.food = mind.selfCap + 10;
    liveOn(p, 'ann', 'eat', eatFor);
    stopDoing(p, 'ann', eatFor + eatFor / 2);
    assert.equal(p.needs.food, mind.selfCap + 10);
  });

  it('is for a guardian, while there is something to stop', () => {
    const p = hungry();
    assert.throws(() => { stopDoing(p, 'ann', 0); }, { message: 'nothing to stop' });
    liveOn(p, 'ann', 'eat', 0);
    assert.throws(() => { stopDoing(p, 'bo', 1); }, { message: 'you are not a guardian' });
    assert.throws(() => { stopDoing(p, 'ann', 1e12); }, { message: /retired/ });
  });
});

describe('loop settings', () => {
    const chosen = { thoughtsPerHour: 6, memoryBytes: 8192, notes: 'Likes rain. Key sk-abc123def456' };

  it('are set by a guardian, and never keep a pasted key', () => {
    assert.equal(setPace(pet(), 'ann', { thoughtsPerHour: 1, memoryBytes: 8192, notes: '', thoughtsPerDay: 5 }).thoughtsPerDay, 5);
    const p = pet();
    assert.deepEqual(setPace(p, 'ann', chosen), { thoughtsPerHour: 6, memoryBytes: 8192, notes: 'Likes rain. Key [removed]' });
    assert.deepEqual(p.pace, setPace(p, 'ann', p.pace ?? defaultPace()));
    assert.throws(() => setPace(p, 'bo', chosen), { message: 'you are not a guardian' });
  });

  it('stay within the limits', () => {
    const p = pet();
    const refuse = (change: object, message: RegExp) => { assert.throws(() => setPace(p, 'ann', { ...chosen, ...change }), message); };
    refuse({ thoughtsPerHour: mind.maxThoughtsPerHour + 1 }, /thoughts/);
    refuse({ thoughtsPerHour: -1 }, /thoughts/);
    refuse({ thoughtsPerHour: 1.5 }, /thoughts/);
    refuse({ thoughtsPerHour: '6' }, /thoughts/);
    refuse({ memoryBytes: 1 }, /memory/);
    refuse({ notes: 7 }, /notes/);
    refuse({ notes: 'x'.repeat(mind.limits.notes + 1) }, /notes/);
    assert.equal(p.pace, undefined);
  });

  it('are shown with what each day used, as the runner reports it', () => {
    const p = pet();
    tally(p, undefined, 0);
    tally(p, { inputTokens: 100, outputTokens: 2 }, 1);
    tally(p, { inputTokens: -5, outputTokens: 'lots' }, 2);
    tally(p, { inputTokens: 1e12 }, 3);
    assert.deepEqual(p.loop, [{ day: 0, actions: 4, thoughts: 3, inputTokens: 100, outputTokens: 2 }]);
    tally(p, undefined, mind.limits.loopDays * DAY);
    assert.deepEqual(p.loop.map((d) => d.day), [mind.limits.loopDays]);
  });
});

describe('the limits on what is set and reported', () => {
  const wanted = { thoughtsPerHour: 0, memoryBytes: mind.limits.minMemoryBytes, notes: 'n'.repeat(mind.limits.notes) };
  it('accepts both ends of each range', () => {
    assert.equal(setPace(pet(), 'ann', wanted).thoughtsPerHour, 0);
    assert.equal(setPace(pet(), 'ann', { ...wanted, thoughtsPerHour: mind.maxThoughtsPerHour, memoryBytes: mind.memoryBytes }).memoryBytes, mind.memoryBytes);
  });
  it('refuses one past them', () => {
    for (const odd of [{ thoughtsPerHour: -1 }, { thoughtsPerHour: 1.5 }, { memoryBytes: mind.memoryBytes + 1 }, { notes: `${wanted.notes}n` }])
      assert.throws(() => { setPace(pet(), 'ann', { ...wanted, ...odd }); }, { name: 'Error' });
  });
  it('counts reported tokens up to the limit and nothing odd', () => {
    const p = pet();
    for (const inputTokens of [mind.limits.reportedTokens, mind.limits.reportedTokens + 1, -5, 0, '9']) tally(p, { inputTokens }, 0);
    assert.equal(p.loop?.[0]?.inputTokens, mind.limits.reportedTokens);
    assert.equal(p.loop[0].actions, 5);
  });
});

describe('which harness decided', () => {
  it('counts only the thoughts said to be from the guardian’s own', () => {
    const p = createPet('p', 'Bo', 'u', 0);
    tally(p, { harness: 'own' }, 0);
    tally(p, { harness: 'someone' }, 1);
    tally(p, { harness: 'own' }, 2);
    assert.deepEqual([p.loop?.[0]?.thoughts, p.loop?.[0]?.own], [3, 2]);
  });
});
