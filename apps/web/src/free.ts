// three.js keeps shapes and pictures on the graphics card until they are told to go.
import * as THREE from 'three';

export function free(root: THREE.Object3D): void {
  root.traverse((part) => {
    const { geometry, material } = part as Partial<THREE.Mesh>;
    geometry?.dispose();
    // Where each copy stands is held on the card too.
    if (part instanceof THREE.InstancedMesh) part.dispose();
    for (const m of [material ?? []].flat()) {
      if ('map' in m) (m.map as THREE.Texture | null)?.dispose();
      m.dispose();
    }
  });
}
