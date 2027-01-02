// A face on anyone without a model of their own, so their mood shows. Two eyes and a mouth, from three.js shapes.
import * as THREE from 'three';

// How far the mouth curves up (positive) or down, and how far the eyes are open.
const FACES: Record<string, { curve: number; open: number }> = {
  happy: { curve: 1, open: 1 }, content: { curve: 0.4, open: 1 }, hungry: { curve: -0.4, open: 1 },
  tired: { curve: 0, open: 0.25 }, sad: { curve: -1, open: 0.8 },
};

export function face(on: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>): { feel: (mood?: string) => void; draw: () => void } {
  const whole = new THREE.Group();
  whole.name = 'face';
  on.add(whole);
  const ink = new THREE.MeshBasicMaterial({ color: '#1b1b1b' });
  const shape = (geometry: THREE.BufferGeometry, x: number, y: number) => {
    const part = new THREE.Mesh(geometry, ink);
    part.position.set(x, y, 0.78);
    whole.add(part);
    return part;
  };
  const eyes = [-0.25, 0.25].map((x) => shape(new THREE.SphereGeometry(0.08), x, 0.2));
  const mouth = shape(new THREE.TorusGeometry(0.22, 0.035, 8, 16, Math.PI), 0, -0.2);
  const feel = (mood?: string) => {
    const look = FACES[mood ?? 'content'] ?? { curve: 0.4, open: 1 };
    for (const eye of eyes) eye.scale.y = look.open;
    // Half a ring: turned over it smiles, and flattened it is a straight line.
    mouth.rotation.z = look.curve < 0 ? 0 : Math.PI;
    mouth.scale.y = Math.max(0.1, Math.abs(look.curve));
  };
  // A model brings its own face, so this one shows only on the plain shape.
  return { feel, draw: () => { whole.visible = on.material.visible; } };
}
