import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'mocha';

const read = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');

describe('block world town', () => {
  it('is built from the same places as the 3D town', () => {
    assert.equal(read('adapters/luanti/creature_bridge/town.json'), read('levels/town.json'), 'run: cp levels/town.json adapters/luanti/creature_bridge/');
  });
});
