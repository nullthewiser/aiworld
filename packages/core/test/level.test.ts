import { describe, it } from 'mocha';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ACTIONS } from '../src/world.ts';

const dir = new URL('../../../levels/', import.meta.url);

describe('levels', () => {
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    it(`${file} has every place with valid coordinates`, () => {
      const { places } = JSON.parse(readFileSync(new URL(file, dir), 'utf8')) as { places: { name: string; x: number; z: number }[] };
      for (const p of places) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z), p.name);
      for (const { place } of Object.values(ACTIONS)) assert.ok(places.some((p) => p.name === place), place);
    });
  }
});
