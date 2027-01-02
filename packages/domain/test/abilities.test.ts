import assert from 'node:assert/strict';
import * as game from '../src/index.ts';

const pet = () => game.createPet('a', 'Bo', 'u', 0);

describe('paths and abilities', () => {
  it('earns ranks by use, with rest between', () => {
    const p = pet();
    game.choosePath(p, 'tinker', 0);
    assert.throws(() => { game.useAbility(p, 'contraption', 0); }, /not learned/);
    game.useAbility(p, 'gadget', 0);
    assert.equal(p.purse, 1);
    assert.throws(() => { game.useAbility(p, 'gadget', 0); }, /not ready/);
    for (let i = 1; i < 5; i++) { p.needs.energy = 100; game.useAbility(p, 'gadget', i * game.DAY); }
    assert.equal(game.rank(p.calling), 1);
    p.needs.energy = 0;
    assert.throws(() => { game.useAbility(p, 'contraption', 9 * game.DAY); }, /tired/);
  });
  it('lets a path change only now and then, and normal has no abilities', () => {
    const p = pet();
    assert.throws(() => { game.useAbility(p, 'glow', 0); }, /not learned/);
    game.choosePath(p, 'normal', 0);
    assert.throws(() => { game.choosePath(p, 'warden', game.DAY); }, /every 7 days/);
    game.choosePath(p, 'warden', 7 * game.DAY);
    p.needs.joy = 50;
    game.useAbility(p, 'steady', 7 * game.DAY);
    assert.equal(p.needs.joy, 62);
    assert.throws(() => { game.choosePath(p, 'wizard', 99 * game.DAY); }, /unknown path/);
  });
});

describe('trying an ability', () => {
  it('costs energy without taking the path, and needs enough of it', () => {
    const first = Object.values(game.paths).flat().filter((a) => a.rank === 0);
    const able = first.find((a) => a.needs);
    assert.ok(able);
    const p = game.createPet('p9', 'Bo', 'ann', 0);
    p.needs.energy = 100;
    p.needs.joy = 50;
    game.tryAbility(p, able.name);
    assert.deepEqual([p.needs.energy < 100 || 'energy' in (able.needs ?? {}), p.calling], [true, undefined]);
    p.needs.energy = 0;
    assert.throws(() => { game.tryAbility(p, able.name); }, { message: 'too tired' });
    const free = first.find((a) => !a.needs);
    assert.ok(free);
    p.needs.energy = 100;
    game.tryAbility(p, free.name);
    assert.equal(p.needs.energy, 100 - free.energy);
    assert.throws(() => { game.tryAbility(p, 'nothing like it'); }, { message: 'that cannot be tried' });
  });
});
