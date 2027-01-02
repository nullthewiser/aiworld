// Rules that must hold whatever players send and however long they stay away.
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import * as fc from 'fast-check';
import * as d from '../src/index.ts';

const T = 1_800_000_000_000;
const needsInRange = (pet: d.Pet) => {
  for (const [need, value] of Object.entries(pet.needs)) assert.ok(value >= 0 && value <= 100, `${need} is ${value}`);
};
// Refusing is fine; anything but a RuleError is a crash.
const allowed = (act: () => unknown) => {
  try { act(); } catch (error) { assert.ok(error instanceof d.RuleError, String(error)); }
};
const step = fc.record({
  after: fc.integer({ min: 0, max: 40 * d.DAY }),
  verb: fc.constantFrom('care', 'work', 'buy'),
  what: fc.oneof(fc.constantFrom(...Object.keys(d.game.actions)), fc.string()),
});

describe('rules under random play', () => {
  it('keeps needs, coins and achievements sane through any history', async () => {
    await fc.assert(fc.property(fc.array(step, { maxLength: 30 }), (steps) => {
      const pet = d.createPet('p', 'Birch', 'ann', T);
      let now = T;
      for (const { after, verb, what } of steps) {
        now += after;
        allowed(() => {
          if (verb === 'care') d.care(pet, 'ann', what, now);
          else if (verb === 'work') d.work(pet, 'ann', what, now);
          else d.buy(pet, 'ann', what, 'purse', now);
        });
        needsInRange(pet);
        assert.ok(pet.purse >= 0, `purse is ${pet.purse}`);
        assert.equal(new Set(pet.achievements).size, pet.achievements.length);
      }
    }));
  });
  it('makes a character or refuses, whatever is typed', async () => {
    await fc.assert(fc.property(fc.string(), fc.string(), fc.string(), (name, species, color) => {
      allowed(() => {
        const pet = d.createPet('p', name, 'ann', T, { species, color });
        assert.equal(pet.name, name.trim());
        assert.match(pet.color, /^#[0-9a-fA-F]{6}$/);
      });
    }));
  });
  it('cleans text to something that cleaning again leaves alone', async () => {
    await fc.assert(fc.property(fc.string({ unit: 'binary' }), (text) => {
      const clean = d.cleanText(text);
      assert.equal(d.cleanText(clean), clean);
    }));
  });
});
