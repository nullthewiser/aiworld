import assert from 'node:assert/strict';
import * as game from '../src/index.ts';

const pet = () => game.createPet('a', 'Bo', 'u', 0);
const change = (p: game.Pet, what: string, value?: unknown, now = 0) => { game.decide(p, 'u', what, value, now); };

describe('daily life', () => {
  it('pays pocket money once a day, up to a full purse', () => {
    const p = pet();
    change(p, 'allowance');
    assert.equal(p.purse, 2);
    assert.throws(() => { change(p, 'allowance'); }, /once a day/);
    p.purse = 20;
    assert.throws(() => { change(p, 'allowance', undefined, game.DAY); }, /full enough/);
  });
  it('holds spending to the guardian’s daily limit', () => {
    const p = pet();
    p.purse = 10;
    change(p, 'dailySpend', 3);
    game.spend(p, 2, 0);
    assert.throws(() => { game.spend(p, 2, 0); }, /spending limit/);
    game.spend(p, 2, game.DAY);
    assert.throws(() => { game.spend(p, 50, 0); }, /cannot cover/);
  });
  it('follows routines and respects limits', () => {
    const p = pet();
    p.needs.food = 20;
    change(p, 'routines', [{ need: 'food', below: 30, do: 'eat' }]);
    assert.equal(game.routineFor(p), 'eat');
    change(p, 'limits', [{ doing: 'explore', awareness: 'author' }, { doing: 'play', awareness: 'nature' }, { doing: 'rest', awareness: 'rule' }]);
    assert.deepEqual(game.toldLimits(p), ['Your guardian asks you not to explore.', 'You are not to rest.']);
    assert.throws(() => { game.liveOn(p, 'u', 'explore', 0); }, /cannot/);
  });
  it('keeps a voice and how to be addressed', () => {
    const p = pet();
    change(p, 'voice', { pitch: 1.2, rate: 1 });
    change(p, 'preferredName', ' Bobby ');
    change(p, 'pronouns', 'they');
    assert.deepEqual([p.life?.voice?.pitch, p.life?.preferredName, p.life?.pronouns], [1.2, 'Bobby', 'they']);
  });
  it('shortens a journey for a fare without ending it', () => {
    const p = pet();
    game.liveOn(p, 'u', 'play', 0);
    game.advance(p, game.HOUR);
    p.purse = 5;
    game.liveOn(p, 'u', 'explore', game.HOUR);
    const before = Number(p.busyUntil);
    change(p, 'hurry', undefined, game.HOUR);
    assert.ok(Number(p.busyUntil) < before && Number(p.activity?.workFrom) > game.HOUR);
  });
  it('refuses nonsense', () => {
    for (const [what, value] of [['nothing', 1], ['dailySpend', 'x'], ['routines', 'x'], ['routines', [{ need: 'x' }]], ['limits', [{ doing: 'fly' }]], ['limits', [{ doing: 'eat', awareness: 'x' }]], ['voice', {}], ['pronouns', 'x'.repeat(30)], ['hurry', 0]] as const) {
      assert.throws(() => { change(pet(), what, value); }, game.RuleError);
    }
  });
});
