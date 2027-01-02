import assert from 'node:assert/strict';
import * as game from '../src/index.ts';

const DAY = game.DAY;
const pet = (id = 'a', level?: number) => {
  const made = game.createPet(id, 'Bo', 'u', 0);
  if (level !== undefined) for (const t of ['trust', 'confidence', 'kindness', 'sociability'] as const) made.nature[t] = made.nurture[t] = level;
  return made;
};

describe('seasons and places', () => {
  it('names the season from the month', () => {
    assert.equal(game.season(Date.UTC(2027, 0, 1)), 'winter');
    assert.equal(game.season(Date.UTC(2027, 6, 1)), 'summer');
  });
  it('lets a place run low and recover, the same for everyone', () => {
    const seen = new Set(Array.from({ length: 400 }, (_, d) => game.condition('grove', d * DAY)));
    assert.deepEqual([...seen].sort((a, b) => a.localeCompare(b)), ['low', 'normal', 'plenty']);
    assert.equal(game.condition('pond', DAY), game.condition('pond', DAY));
  });
});

describe('forms', () => {
  it('gives a grown character the form its upbringing earned, and a young one none', () => {
    assert.equal(game.form(pet('a', 80), 20 * DAY), 'trailblazer');
    assert.equal(game.form(pet('a', 80), DAY), undefined);
    assert.equal(game.form(pet('a', 50), 20 * DAY), undefined);
  });
});

describe('history', () => {
  it('keeps one entry for each day on which they changed', () => {
    const p = pet();
    game.advance(p, DAY);
    game.advance(p, DAY + game.HOUR);
    assert.equal(p.history?.length, 1);
    p.nature.trust += 10;
    game.advance(p, 2 * DAY);
    assert.equal(p.history.length, 2);
  });
});

describe('wild creatures', () => {
  const out = () => { const p = pet('a', 100); p.at = 'grove'; return p; };
  it('has nothing to meet for someone nowhere in town', () => {
    assert.equal(game.wild(pet(), 0), undefined);
    assert.throws(() => game.befriend(pet(), 'u', 0), /no one new/);
  });
  it('allows one try a day, and stops at three companions', () => {
    const p = out();
    let day = 0;
    for (; (p.companions?.length ?? 0) < 3 && day < 40; day++) {
      if (!game.wild(p, day * DAY)) continue;
      game.befriend(p, 'u', day * DAY);
      if (game.wild(p, day * DAY)) assert.throws(() => game.befriend(p, 'u', day * DAY), /one try|at most/);
    }
    assert.equal(p.companions?.length, 3);
    while (!game.wild(p, day * DAY)) day++;
    assert.throws(() => game.befriend(p, 'u', day * DAY), /at most/);
  });
  it('lets a companion add to what it is good at, only when that is gained', () => {
    const p = pet('a', 50);
    p.companions = [{ kind: 'squirrel', since: 0 }];
    p.needs.food = 30;
    game.liveOn(p, 'u', 'eat', 0);
    game.advance(p, Number(p.busyUntil));
    assert.equal(p.needs.food, 48);
  });
});

describe('young', () => {
  const grown = 20 * DAY;
  it('inherits from both, once the parents are grown and rested', () => {
    const a = pet('a', 40), b = pet('b', 60);
    assert.throws(() => game.breed(a, a, 'u', 'c', grown), /two/);
    assert.throws(() => game.breed(a, b, 'u', 'c', DAY), /not grown/);
    const design = game.breed(a, b, 'u', 'c', grown);
    assert.ok(Math.abs((design.traits?.trust ?? 0) - 50) <= 8);
    assert.ok([a.species, b.species].includes(String(design.species)));
    assert.throws(() => game.breed(a, b, 'u', 'd', grown + DAY), /more time/);
  });
  it('refuses a person with an animal', () => {
    const a = pet('a'), b = pet('b');
    b.kind = 'person';
    assert.throws(() => game.breed(a, b, 'u', 'c', grown), /same kind/);
  });
});
