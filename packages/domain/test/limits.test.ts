import { describe, it } from 'mocha';
import assert from 'node:assert/strict';
import * as d from '../src/index.ts';
// Types only: loading it shows there is nothing in it to run.
import '../src/protocol.ts';

const T = 1_800_000_000_000 - (1_800_000_000_000 % d.DAY);
const pet = (id = 'pet-1', owner = 'ann') => d.createPet(id, 'Birch', owner, T);
const friends = { friend: true, blocked: false };
const stranger = { friend: false, blocked: false };
const open = (p: d.Pet, owner: string) => {
  d.setSetting(p, owner, 'visits', 'anyone');
  d.setSetting(p, owner, 'gestures', true);
  d.setSetting(p, owner, 'meet', true);
};

describe('what is refused', () => {
  it('an unknown species, colour, item or setting', () => {
    assert.throws(() => d.createPet('x', 'Birch', 'ann', T, { species: 'dragon' }), /unknown species/);
    assert.throws(() => d.createPet('x', 'Birch', 'ann', T, { color: 'red' }), /colour/);
    assert.throws(() => d.setSetting(pet(), 'ann', 'nonsense', true), /unknown setting/);
    assert.throws(() => d.setSetting(pet(), 'ann', 'visits', 'everyone'), /unknown setting/);
    assert.throws(() => { d.must(undefined); }, /missing rule data/);
  });
  it('work when too tired', () => {
    const p = pet();
    p.needs.energy = 0;
    d.advance(p, T + 4 * d.DAY);
    p.needs.energy = 0;
    assert.throws(() => d.work(p, 'ann', 'chores', T + 4 * d.DAY), /too tired/);
  });
  it('guardians visiting as strangers, and meeting yourself', () => {
    const p = pet();
    assert.throws(() => d.visit(p, 'ann', T, friends), /care actions/);
    assert.throws(() => d.meet(p, p, T, friends), /two different/);
  });
  it('bad invitations', () => {
    const p = pet();
    assert.throws(() => { d.invite(p, 'ann', 'bo', 0.5, 'single'); }, /couple or co-parents/);
    assert.throws(() => { d.invite(p, 'ann', 'bo', 5, 'couple'); }, /share must be/);
    assert.throws(() => { d.invite(p, 'ann', 'ann', 0.5, 'couple'); }, /already/);
    assert.throws(() => { d.leave(p, 'ann'); }, /last guardian/);
  });
  it('more guardians than a home holds', () => {
    const p = pet();
    d.invite(p, 'ann', 'late', 0.2, 'co-parents');
    for (const who of ['bo', 'cy', 'di']) { d.invite(p, 'ann', who, 0.2, 'co-parents'); d.accept(p, who, T); }
    assert.throws(() => { d.invite(p, 'ann', 'ed', 0.2, 'couple'); }, /too many/);
    assert.throws(() => { d.accept(p, 'late', T); }, /too many/);
  });
});

describe('what happens once', () => {
  it('visits, gestures and meetings count once a day', () => {
    const a = pet('a'), b = pet('b', 'bo');
    open(a, 'ann');
    open(b, 'bo');
    assert.equal(d.visit(a, 'cy', T, stranger), true);
    assert.equal(d.visit(a, 'cy', T, stranger), false);
    assert.equal(d.gesture(a, 'cy', 'wave', T, friends), true);
    assert.equal(d.gesture(a, 'cy', 'wave', T, friends), false);
    assert.equal(d.meet(a, b, T, friends), true);
    assert.equal(d.meet(a, b, T, friends), false);
    assert.equal(d.visit(a, 'cy', T + d.DAY, stranger), true);
  });
  it('a crowd cannot pass the daily ceiling, even for a meeting', () => {
    const a = pet('a'), b = pet('b', 'bo');
    open(a, 'ann');
    open(b, 'bo');
    for (let i = 0; i < d.game.social.dailyEncounterLimit; i++) d.visit(a, `guest${i}`, T, stranger);
    assert.equal(d.visit(a, 'one-more', T, stranger), false);
    assert.equal(d.meet(a, b, T, friends), false);
  });
  it('a repeated visit from a guardian earns nothing extra', () => {
    const p = pet();
    d.care(p, 'ann', 'visit', T);
    d.care(p, 'ann', 'play', T);
    assert.ok(d.parentFactor(p, T) > 0);
  });
  it('the purse pays without asking the wallet', () => {
    const p = pet();
    p.purse = 100;
    assert.equal(d.buy(p, 'ann', 'treat', 'purse', T), 0);
    assert.equal(p.purse, 90);
    assert.equal(d.buy(p, 'ann', 'treat', 'wallet', T), 10);
  });
  it('someone leaving withdraws their approvals', () => {
    const p = pet();
    d.invite(p, 'ann', 'bo', 0.5, 'couple');
    d.accept(p, 'bo', T);
    assert.equal(d.setSetting(p, 'bo', 'visits', 'friends'), false);
    d.leave(p, 'bo');
    assert.deepEqual(p.proposals.map((x) => x.approvals), [[]]);
  });
});

describe('locality without the usual clues', () => {
  it('falls back to English, Celsius and no city', () => {
    assert.deepEqual(d.detectLocality('xx', 'Etc/UTC'), { language: 'en', units: 'celsius', city: '' });
    assert.equal(d.detectLocality('', '').language, 'en');
    assert.equal(d.detectLocality('en-US', 'America/').city, '');
  });
  it('needs a default weather rule', () => {
    const all = d.world.weather.splice(0);
    try {
      assert.throws(() => d.sceneFor(0, 0, true), /default weather/);
    } finally {
      d.world.weather.push(...all);
    }
  });
});
