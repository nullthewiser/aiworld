import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { chooseMemory, remember, sizeOf, type Memory } from '../src/memory.ts';

const old: Memory = { at: 1, text: 'the first day', importance: 0 };

describe('choosing what to remember', () => {
  it('keeps a chosen memory when others have to go', () => {
    const kept = chooseMemory([old], 1, 'keep');
    const next: Memory = { at: 2, text: 'something bigger', importance: 9 };
    assert.deepEqual(remember(kept, next, { bytes: sizeOf(kept) + 2, halfLifeHours: 1 }), kept);
    assert.deepEqual(remember([old], next, { bytes: sizeOf([next]), halfLifeHours: 1 }), [next]);
  });
  it('lets go of one again, or forgets it at once', () => {
    assert.deepEqual(chooseMemory(chooseMemory([old], 1, 'keep'), 1, 'release'), [{ ...old, kept: false }]);
    assert.deepEqual(chooseMemory([old], 1, 'forget'), []);
    assert.deepEqual(chooseMemory([old], 2, 'keep'), [old]);
  });
});
