// Ways around the town, from a navigation mesh of the ground and what stands on it (Recast).
import { NavMeshQuery, init } from '@recast-navigation/core';
import { generateSoloNavMesh } from '@recast-navigation/generators';
import type { Box3 } from 'three';
import type { Route } from './cast.ts';

const HALF = 15;
// The six faces of a box as triangles, by corner: bit 1 is x, bit 2 is y, bit 4 is z.
const FACES = [2, 6, 7, 2, 7, 3, 0, 1, 5, 0, 5, 4, 0, 4, 6, 0, 6, 2, 1, 3, 7, 1, 7, 5, 0, 2, 3, 0, 3, 1, 4, 5, 7, 4, 7, 6];

function triangles(blocks: Box3[]) {
  const positions = [-HALF, 0, -HALF, -HALF, 0, HALF, HALF, 0, HALF, HALF, 0, -HALF];
  const indices = [0, 1, 2, 0, 2, 3];
  for (const { min, max } of blocks) {
    const first = positions.length / 3;
    for (let c = 0; c < 8; c++) positions.push(c & 1 ? max.x : min.x, c & 2 ? max.y : min.y, c & 4 ? max.z : min.z);
    indices.push(...FACES.map((corner) => first + corner));
  }
  return { positions, indices };
}

/** Without a mesh, everyone walks straight, as before. */
export async function navigator(blocks: Box3[]): Promise<Route> {
  await init();
  const { positions, indices } = triangles(blocks);
  const built = generateSoloNavMesh(positions, indices, { cs: 0.25, ch: 0.2, walkableRadius: 3, walkableHeight: 8, walkableClimb: 1 });
  if (!built.success) return (_, to) => to;
  const query = new NavMeshQuery(built.navMesh);
  return (from, to) => {
    const { path } = query.computePath({ x: from.x, y: 0, z: from.z }, { x: to.x, y: 0, z: to.z });
    // The first point is where they stand.
    return path[1] ?? to;
  };
}
