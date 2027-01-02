import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import learning from '../rules/learning.json' with { type: 'json' };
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

describe('a day in the city', () => {
  it('takes longer and costs more, and something from it comes home', () => {
    const p = pet();
    p.purse = 10;
    decide(p, 'venture', 'city');
    assert.equal(p.purse, 4);
    assert.throws(() => { decide(p, 'back', undefined, 7 * game.HOUR); }, { message: 'they are not back yet' });
    decide(p, 'back', undefined, 8 * game.HOUR);
    const [found] = Object.keys(p.life?.finds ?? {});
    assert.ok(['postcard', 'ribbon', 'button'].includes(found ?? ''), found);
  });
});

describe('outings that are refused', () => {
  it('needs them free, home and rested, and asks only what someone teaches', () => {
    const p = pet();
    p.busyUntil = 10;
    assert.throws(() => { decide(p, 'venture', 'forest'); }, { message: 'still busy' });
    p.busyUntil = 0;
    p.needs.energy = 0;
    assert.throws(() => { decide(p, 'venture', 'forest'); }, { message: 'Bo is too tired to go that far' });
    p.needs.energy = 100;
    decide(p, 'venture', 'forest');
    assert.throws(() => { decide(p, 'venture', 'forest', DAY); }, { message: 'welcome them back first' });
    assert.throws(() => { decide(pet(), 'ask', 'juggling'); }, { message: 'nobody teaches that' });
  });
  it('finds nothing or something when asking, once a day', () => {
    const skill = game.must(Object.values(learning.places)[0]).skill;
    const answers = new Set<unknown>();
    for (let day = 0; day < 40 && answers.size < 2; day++) {
      const p = pet();
      decide(p, 'ask', skill, day * DAY);
      answers.add(p.life?.answered);
      assert.throws(() => { decide(p, 'ask', skill, day * DAY); }, { message: 'one question a day' });
    }
    assert.deepEqual([answers.size, answers.has('learned'), answers.has('nothing')], [2, true, true]);
  });
});

describe('asking around', () => {
  const skill = game.must(Object.values(learning.places)[0]).skill;
  it('takes some nerve', () => {
    const shy = pet();
    shy.nature.sociability = shy.nurture.sociability = 0;
    assert.throws(() => { decide(shy, 'ask', skill); }, { message: 'Bo is too shy to ask' });
  });
  it('adds to lessons already had', () => {
    for (let day = 0; day < 40; day++) {
      const p = pet();
      p.lessons = { [skill]: 2 };
      decide(p, 'ask', skill, day * DAY);
      if (p.life?.answered !== 'learned') continue;
      assert.equal(p.lessons[skill], 3);
      return;
    }
    assert.fail('nobody ever told them');
  });
});

describe('a setting added after they were born', () => {
  it('starts at its tightest', () => {
    const p = pet();
    delete (p.settings as Partial<game.Settings>).builds;
    assert.equal(game.setSetting(p, 'ann', 'builds', false), true);
    assert.equal(p.settings.builds, false);
  });
});
