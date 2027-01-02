import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import * as game from '../src/index.ts';

const DAY = game.DAY;
const pet = () => {
  const made = game.createPet('p1', 'Bo', 'ann', 0, { traits: { sociability: 70 } });
  made.purse = 50;
  return made;
};
const decide = (p: game.Pet, what: string, value: unknown, now = 0) => { game.decide(p, 'ann', what, value, now); };

describe('outings', () => {
  it('takes one scenic ride a day, for its fare', () => {
    const p = pet();
    decide(p, 'ride', 'river');
    assert.equal(p.purse, 48);
    assert.throws(() => { decide(p, 'ride', 'hills'); }, { message: 'one ride a day' });
  });
  it('moves house, not too often, and neighbours gain from it', () => {
    const p = pet(), q = pet();
    decide(p, 'home', 'meadow');
    assert.throws(() => { decide(p, 'home', 'meadow'); }, { message: 'they already live there' });
    assert.throws(() => { decide(p, 'home', 'harbour'); }, { message: 'they can move every 7 days' });
    assert.throws(() => { decide(p, 'home', 'moon'); }, { message: 'unknown neighbourhood' });
    decide(q, 'home', 'meadow');
    p.needs.joy = 10;
    q.needs.joy = 10;
    game.neighbours(p, q);
    assert.deepEqual([p.needs.joy, q.needs.joy], [15, 15]);
  });
  it('asks a stranger once a day, and may learn from them', () => {
    const p = pet();
    decide(p, 'ask', 'lore');
    assert.equal(p.lessons?.lore ?? 0, p.life?.answered === 'learned' ? 1 : 0);
    assert.throws(() => { decide(p, 'ask', 'lore'); }, { message: 'one question a day' });
    assert.throws(() => { decide(p, 'ask', 'flying'); }, { message: 'nobody teaches that' });
  });
  it('passes an exam answered in time, after the lessons', () => {
    const p = pet();
    assert.throws(() => { decide(p, 'exam', 'apprentice'); }, { message: 'finish the lessons first' });
    p.lessons = { learning: 3 };
    assert.throws(() => { decide(p, 'answers', []); }, { message: 'no exam has been started' });
    decide(p, 'exam', 'apprentice');
    decide(p, 'answers', [1, 0, 2], game.examMinutes * 60000 + 1);
    assert.equal(p.life?.answered, 'failed');
    decide(p, 'exam', 'apprentice');
    decide(p, 'answers', [1, 0, 2]);
    assert.deepEqual(p.life.passed, ['apprentice']);
    assert.throws(() => { decide(p, 'exam', 'apprentice'); }, { message: 'already passed' });
  });
  it('tries an ability once a day without taking its path', () => {
    const p = pet();
    decide(p, 'trial', 'steady');
    assert.equal(p.calling, undefined);
    assert.throws(() => { decide(p, 'trial', 'steady'); }, { message: 'one try a day' });
    assert.throws(() => { decide(p, 'trial', 'starfall', DAY); }, { message: 'that cannot be tried' });
  });
  it('suggests who could complete a career together', () => {
    const others = [{ name: 'Al', skills: { lore: 1 } }, { name: 'Cy' }];
    assert.deepEqual(game.teamCareers({ crafting: 1 }, others), [{ career: 'inventor', with: 'Al' }]);
    assert.deepEqual(game.teamCareers({ crafting: 1, lore: 1 }, others), []);
  });
  it('suggests careers that fit the skills', () => {
    assert.deepEqual(game.careersFor({ crafting: 2, lore: 1 }), ['builder', 'inventor']);
    assert.deepEqual(game.careersFor({}), []);
  });
});

describe('expeditions', () => {
  it('keeps them away for the hours it takes, then brings one thing home', () => {
    const p = pet();
    const energy = p.needs.energy;
    decide(p, 'venture', 'hills');
    assert.deepEqual([p.purse, p.needs.energy, p.busyUntil], [48, energy - 30, 4 * game.HOUR]);
    assert.throws(() => { game.liveOn(p, 'ann', 'play', game.HOUR); }, { message: 'still busy' });
    assert.throws(() => { decide(p, 'back', undefined, game.HOUR); }, { message: 'they are not back yet' });
    decide(p, 'back', undefined, 4 * game.HOUR);
    const found = Object.entries(p.life?.finds ?? {});
    assert.equal(found.length, 1);
    assert.ok(game.beyond.hills.finds.includes(found[0]?.[0] ?? ''));
    assert.throws(() => { decide(p, 'back', undefined, 4 * game.HOUR); }, { message: 'they are not away' });
  });
  it('needs the energy, the fare and somewhere known', () => {
    const p = pet();
    p.needs.energy = 5;
    assert.throws(() => { decide(p, 'venture', 'forest'); }, /too tired/);
    assert.throws(() => { decide(p, 'venture', 'moon'); }, { message: 'unknown place' });
    p.needs.energy = 90;
    p.purse = 0;
    assert.throws(() => { decide(p, 'venture', 'coast'); }, /cannot cover/);
  });
});

describe('asking a stranger', () => {
  it('takes some courage, and does not always teach', () => {
    const shy = game.createPet('p2', 'Mo', 'ann', 0, { traits: { sociability: 20 } });
    shy.nurture.sociability = 20;
    assert.throws(() => { decide(shy, 'ask', 'lore'); }, { message: 'Mo is too shy to ask' });
    const p = pet();
    const heard = new Set<string>();
    for (let day = 0; day < 40; day++) {
      decide(p, 'ask', 'lore', day * DAY);
      heard.add(String(p.life?.answered));
    }
    assert.deepEqual([...heard].toSorted((a, b) => a.localeCompare(b)), ['learned', 'nothing']);
    // What is heard adds up from none.
    assert.ok((p.lessons?.lore ?? 0) > 1);
  });
});

describe('setting out again', () => {
  it('waits until they are free, and welcomed back', () => {
    const p = pet();
    p.busyUntil = 10;
    assert.throws(() => { decide(p, 'venture', 'hills', 5); }, { message: 'still busy' });
    decide(p, 'venture', 'hills', 10);
    assert.throws(() => { decide(p, 'venture', 'hills', 10 + 4 * game.HOUR); }, { message: 'welcome them back first' });
  });
});
