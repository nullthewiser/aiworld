import { describe, it } from 'mocha';
import assert from 'node:assert/strict';
import * as d from '../src/index.ts';

const T = 1_800_000_000_000 - (1_800_000_000_000 % d.DAY);
const pet = () => d.createPet('pet-1', 'Birch', 'ann', T);

describe('life', () => {
  it('nature is fixed by id, nurture changes with treatment', () => {
    const kind = pet(), harsh = pet();
    assert.deepEqual(kind.nature, harsh.nature);
    d.care(kind, 'ann', 'comfort', T);
    d.care(harsh, 'ann', 'scold', T);
    assert.ok(d.temperament(kind).trust > d.temperament(harsh).trust);
    assert.ok(d.parentFactor(kind, T) > d.parentFactor(harsh, T));
  });
  it('absence is felt but capped', () => {
    const p = pet();
    d.advance(p, T + 60 * d.DAY);
    assert.equal(p.needs.food, 20);
    assert.equal(p.nurture.trust, 30);
  });
  it('grows up and eventually retires', () => {
    const p = pet();
    assert.equal(d.stage(p, T), 'baby');
    assert.equal(d.stage(p, T + 12 * d.DAY), 'teen');
    assert.throws(() => d.care(p, 'ann', 'play', T + 200 * d.DAY), /memory garden/);
  });
});

describe('family', () => {
  it('co-parenting needs an accepted invite and splits the share', () => {
    const p = pet();
    assert.throws(() => { d.accept(p, 'bo', T); }, /no invitation/);
    d.invite(p, 'ann', 'bo', 0.5, 'co-parents');
    d.accept(p, 'bo', T);
    assert.deepEqual(p.guardians.map((g) => g.share), [0.5, 0.5]);
    d.leave(p, 'bo');
    assert.equal(p.arrangement, 'single');
    assert.equal(p.guardians[0]?.share, 1);
  });
  it('a single parent who shows up scores as well as a couple', () => {
    const solo = pet(), pair = pet();
    d.invite(pair, 'ann', 'bo', 0.5, 'couple');
    d.accept(pair, 'bo', T);
    d.care(solo, 'ann', 'play', T);
    d.care(pair, 'ann', 'play', T);
    d.care(pair, 'bo', 'play', T);
    assert.equal(d.parentFactor(solo, T), d.parentFactor(pair, T));
  });
});

describe('points and economy', () => {
  it('caps rewards per day', () => {
    const p = pet();
    const points = [1, 2, 3, 4, 5].map(() => d.care(p, 'ann', 'play', T).points);
    assert.deepEqual(points, [2, 2, 2, 0, 0]);
  });
  it('jobs depend on life stage and fill the purse', () => {
    const p = pet();
    assert.throws(() => d.work(p, 'ann', 'chores', T), /life stage/);
    assert.equal(d.work(p, 'ann', 'chores', T + 4 * d.DAY), 5);
    assert.throws(() => d.work(p, 'ann', 'chores', T + 4 * d.DAY), /resting/);
    assert.throws(() => d.buy(p, 'ann', 'toy', 'purse', T + 4 * d.DAY), /not enough/);
  });
  it('rejects strangers and unknown names', () => {
    assert.throws(() => d.care(pet(), 'eve', 'play', T), /not a guardian/);
    assert.throws(() => d.care(pet(), 'ann', 'constructor', T), /unknown action/);
  });
});

const friend = { friend: true, blocked: false };
const stranger = { friend: false, blocked: false };

describe('design and environment', () => {
  it('takes a designed personality, and can ignore upbringing', () => {
    const p = d.createPet('x', 'Sam', 'ann', T, { kind: 'person', traits: { trust: 70 }, environment: false });
    d.care(p, 'ann', 'scold', T);
    assert.equal(p.nature.trust, 70);
    assert.equal(p.nurture.trust, 50);
    assert.throws(() => d.createPet('x', 'Sam', 'ann', T, { traits: { trust: 99 } }), /20 to 80/);
  });
});

describe('privacy and social', () => {
  it('starts closed', () => {
    const p = pet();
    assert.equal(d.canSee(p, 'bo', friend), false);
    assert.throws(() => d.visit(p, 'bo', T, friend), /not open/);
    assert.throws(() => d.gesture(p, 'bo', 'wave', T, friend), /not open/);
  });
  it('needs every guardian to open up, but only one to close', () => {
    const p = pet();
    d.invite(p, 'ann', 'bo', 0.5, 'couple');
    d.accept(p, 'bo', T);
    assert.equal(d.setSetting(p, 'ann', 'visits', 'friends'), false);
    assert.equal(d.setSetting(p, 'bo', 'visits', 'friends'), true);
    assert.equal(d.visit(p, 'cy', T, friend), true);
    assert.throws(() => d.visit(p, 'di', T, stranger), /not open/);
    assert.equal(d.setSetting(p, 'bo', 'visits', 'nobody'), true);
  });
  it('lets animals meet only when both allow it', () => {
    const a = pet(), b = d.createPet('pet-2', 'Fern', 'bo', T);
    assert.throws(() => d.meet(a, b, T, friend), /both homes/);
    d.setSetting(a, 'ann', 'meet', true);
    d.setSetting(b, 'bo', 'meet', true);
    assert.equal(d.meet(a, b, T, friend), true);
    assert.equal(d.meet(a, b, T, friend), false);
  });
});

describe('ready-made characters', () => {
  it('each make a character as designed', () => {
    for (const { id, kind, species, color, traits } of d.stockCharacters) {
      const pet = d.createPet(id, 'Bo', 'ann', 0, { kind, color, traits, ...(species ? { species } : {}) });
      assert.deepEqual([pet.species, pet.color, pet.nature], [species ?? 'person', color, traits]);
    }
    assert.equal(new Set(d.stockCharacters.map((c) => c.id)).size, d.stockCharacters.length);
  });
});

describe('bodies from packs', () => {
  const pack = { id: 'pp', title: 'P', author: 'a', licence: 'CC0-1.0', models: ['one.glb'], textures: [] };
  const body = { model: 'one.glb', size: 1, title: ['One', 'Un', 'Uno'], idle: 'idle', walk: 'walk' };
  it('are read from a pack, and only for models it brings', () => {
    assert.deepEqual(d.packManifest({ ...pack, characters: [body] }).characters, [body]);
    assert.throws(() => d.packManifest({ ...pack, characters: [{ ...body, model: 'two.glb' }] }), /model the pack lists/);
    for (const size of [0, 9, '1']) assert.throws(() => d.packManifest({ ...pack, characters: [{ ...body, size }] }), /size/);
  });
  it('can be chosen for a new character', () => {
    const chosen = d.must(d.bodies[0]).model;
    assert.equal(d.createPet('a', 'Bo', 'u', 0, { body: chosen }).body, chosen);
    assert.equal(d.createPet('a', 'Bo', 'u', 0).body, undefined);
    assert.throws(() => d.createPet('a', 'Bo', 'u', 0, { body: 'nothing.glb' }), /no installed pack/);
  });
});

describe('ready-made skills', () => {
  it('can all be taught in every language, within the room there is', () => {
    const pet = d.createPet('a', 'Bo', 'u', 0);
    for (const text of d.readySkills.flatMap((s) => s.text)) {
      assert.equal(d.setPace(pet, 'u', { thoughtsPerHour: 1, memoryBytes: d.mind.memoryBytes, notes: text }).notes, text);
    }
    assert.equal(d.withSkill('', 'Be kind.'), 'Be kind.');
    assert.equal(d.withSkill('Be brief.', 'Be kind.'), 'Be brief.\nBe kind.');
    assert.equal(d.withSkill('x'.repeat(d.mind.limits.notes), 'Be kind.'), undefined);
  });
});
