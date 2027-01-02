import assert from 'node:assert/strict';
import * as game from '../src/index.ts';

const pet = () => game.createPet('a', 'Bo', 'u', 0);

describe('time spent in places', () => {
  it('counts finished visits only', () => {
    const p = pet();
    game.liveOn(p, 'u', 'play', 0);
    game.stopDoing(p, 'u', game.HOUR / 60);
    assert.deepEqual(p.visits, undefined);
    game.liveOn(p, 'u', 'play', game.HOUR);
    game.advance(p, 2 * game.HOUR);
    assert.deepEqual(p.visits, { pond: 1 });
  });
  it('gives a favourite and familiarity with practice, to a limit', () => {
    const p = pet();
    assert.equal(game.favourite(p), undefined);
    p.visits = { pond: 45, dam: 12 };
    assert.equal(game.favourite(p), 'pond');
    assert.deepEqual(game.familiarPlaces(p), { pond: 3, dam: 1 });
    assert.equal(game.familiarity(p, undefined), 0);
  });
  it('adds what a character has just done to the town’s count, and wears the ground from it', () => {
    assert.equal(game.treadTown({ pond: 4 }, undefined, undefined), undefined);
    assert.equal(game.treadTown({}, { dam: 2 }, { dam: 2 }), undefined);
    assert.deepEqual(game.treadTown({ pond: 4 }, { dam: 2 }, { dam: 3, pond: 1 }), { pond: 5, dam: 1 });
    assert.deepEqual(game.townWear({ pond: 49, dam: 100, lodge: 9000 }), { pond: 0, dam: 2, lodge: 3 });
  });
  it('shapes what a grown character becomes when no trait stands out more', () => {
    const p = pet();
    p.nature = p.nurture = { trust: 50, confidence: 50, kindness: 50, sociability: 50 };
    p.visits = { dam: 20 };
    assert.equal(game.form(p, 30 * game.DAY), 'wayfarer');
  });
});
