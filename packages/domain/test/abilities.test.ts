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

describe('branches and the household', () => {
  it('opens a branch after practice and then reaches the others', () => {
    const p = pet(), other = { ...pet(), id: 'b' };
    game.choosePath(p, 'bard', 0);
    for (let i = 0; i < 5; i++) { p.needs.energy = 100; game.useAbility(p, 'tune', i * game.DAY); }
    assert.deepEqual(game.learned(p.calling).map((a) => a.name), ['tune', 'chorus']);
    assert.deepEqual(game.reach(p, 'tune', [other], 5 * game.DAY), []);
    p.needs.energy = 100;
    game.useAbility(p, 'chorus', 5 * game.DAY);
    game.advance(other, 5 * game.DAY);
    const joy = other.needs.joy;
    assert.deepEqual(game.reach(p, 'chorus', [p, other], 5 * game.DAY), [other]);
    assert.equal(other.needs.joy, Math.min(100, joy + 14));
  });
  it('keeps the branch closed until the first ability has been practised', () => {
    const p = pet();
    game.choosePath(p, 'gardener', 0);
    p.calling = { ...game.must(p.calling), uses: 5 };
    assert.throws(() => { game.useAbility(p, 'feast', 0); }, /not learned/);
  });
});

describe('abilities that ask for nothing but energy', () => {
  it('can be tried and used', () => {
    const p = pet();
    assert.deepEqual([game.learned(undefined), game.learned({ path: 'gone', chosenDay: 0, uses: 0, readyAt: {} })], [[], []]);
    game.tryAbility(p, 'gadget');
    assert.throws(() => { game.tryAbility({ ...pet(), needs: { ...p.needs, energy: 0 } }, 'gadget'); }, { message: 'too tired' });
    game.choosePath(p, 'tinker', 0);
    const coins = p.purse;
    p.needs.energy = 100;
    game.useAbility(p, 'gadget', 0);
    assert.equal(p.purse, coins + 1);
    p.needs.energy = 0;
    assert.throws(() => { game.useAbility(p, 'gadget', 7 * game.DAY); }, { message: 'too tired' });
  });
});
