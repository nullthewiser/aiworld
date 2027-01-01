import { describe, it } from 'mocha';
import assert from 'node:assert/strict';
import { newState, tick, type Profile } from '../src/world.ts';

const profile: Profile = { name: 'T', species: 'beaver', likes: { eat: 1, sleep: 1, swim: 1, build: 1 } };

describe('world', () => it('keeps needs healthy over a long run', () => {
  let state = newState();
  for (let i = 0; i < 2000; i++) {
    state = tick(state, profile);
    for (const value of Object.values(state.needs)) assert.ok(value > 0 && value <= 100, `tick ${i}: ${value}`);
  }
  assert.equal(state.journal.length, 50);
}));
