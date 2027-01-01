import { describe, it } from 'mocha';
import assert from 'node:assert/strict';
import { DAY, around, createPet, defaultPace, liveOn, mind, setPace, tally, travelSeconds } from '../src/index.ts';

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

describe('loop settings', () => {
  const chosen = { thoughtsPerHour: 6, memoryBytes: 8192, notes: 'Likes rain. Key sk-abc123def456' };

  it('are set by a guardian, and never keep a pasted key', () => {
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
