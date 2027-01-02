import assert from 'node:assert/strict';
import * as game from '../src/index.ts';

const DAY = game.DAY;
const NOON = 5 * DAY + 12 * game.HOUR;
const pupil = () => game.createPet('a', 'Bo', 'u', 0);

describe('places to learn', () => {
  it('opens by the player’s own clock', () => {
    assert.ok(game.isOpen('school', NOON, 0));
    assert.ok(!game.isOpen('school', NOON, 12 * 60));
  });
  it('teaches, charges and makes them rest before the next lesson', () => {
    const p = pupil();
    p.purse = 5;
    game.attend(p, 'u', 'workshop', 0, NOON);
    assert.equal(p.purse, 3);
    assert.throws(() => { game.attend(p, 'u', 'school', 0, NOON + game.HOUR); }, /last lesson/);
  });
  it('has only so many seats an hour', () => {
    const first = game.takeSeat('workshop', undefined, NOON);
    assert.equal(first.taken, 1);
    const full = { hour: first.hour, taken: game.lessons.workshop.seats };
    assert.throws(() => { game.takeSeat('workshop', full, NOON + 1); }, /workshop is full/);
    assert.deepEqual(game.takeSeat('workshop', full, NOON + game.HOUR), { hour: first.hour + 1, taken: 1 });
  });
  it('raises job pay with each level', () => {
    const p = pupil();
    assert.equal(game.skillBonus(p), 0);
    p.lessons = { learning: 7, lore: 3 };
    assert.deepEqual(game.skillLevels(p), { learning: 2, lore: 1 });
    assert.equal(game.skillBonus(p), 3);
  });
  it('refuses the young, the tired, the penniless, closed doors and odd clocks', () => {
    assert.throws(() => { game.attend(pupil(), 'u', 'school', 0, 12 * game.HOUR); }, /too young/);
    assert.throws(() => { game.attend(pupil(), 'u', 'school', 0, 5 * DAY); }, /open from/);
    assert.throws(() => { game.attend(pupil(), 'u', 'school', 9999, NOON); }, /time zone/);
    assert.throws(() => { game.attend(pupil(), 'u', 'nowhere', 0, NOON); }, /unknown place/);
    assert.throws(() => { game.attend(pupil(), 'u', 'workshop', 0, NOON); }, /purse/);
    const tired = pupil();
    tired.updatedAt = NOON;
    tired.needs.energy = 0;
    assert.throws(() => { game.attend(tired, 'u', 'school', 0, NOON); }, /too tired/);
  });
});

describe('model replies', () => {
  it('lose links, addresses and markup, and keep the words', () => {
    assert.equal(game.safeReply('Hi <b>you</b>, see https://x.test/a or mail me@x.test now'), 'Hi you, see or mail now');
    assert.equal(game.safeReply('a'.repeat(900)).length, 600);
  });
});
