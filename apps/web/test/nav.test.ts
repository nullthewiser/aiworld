import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { navigator } from '../src/nav.ts';

describe('ways around the town', () => {
  it('goes straight across open ground and around what stands in the way', async () => {
    const from = { x: -10, z: 0 }, to = { x: 10, z: 0 };
    const open = (await navigator([]))(from, to);
    assert.ok(Math.abs(open.z) < 0.5);
    const wall = new Box3(new Vector3(-1, 0, -6), new Vector3(1, 3, 6));
    const round = (await navigator([wall]))(from, to);
    assert.ok(Math.abs(round.z) > 5);
  });
});
