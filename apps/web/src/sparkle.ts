// A short burst of light around someone who has just used an ability.
import * as THREE from 'three';

const FRAMES = 90;

// People who ask their device for less movement get none of it.
const still = () => (globalThis as Partial<typeof globalThis>).matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

export function sparkle(on: THREE.Object3D): { seen: (used: number) => void; draw: () => void; lit: () => boolean; dispose: () => void } {
  let left = 0;
  let before: number | undefined;
  let points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> | undefined;
  const burst = () => {
    if (still()) return;
    const spread = Array.from({ length: 180 }, (_, i) => (i % 3 === 1 ? THREE.MathUtils.randFloat(0, 2) : THREE.MathUtils.randFloatSpread(3)));
    points ??= new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: '#ffd45c', size: 0.18, transparent: true }));
    points.geometry.setAttribute('position', new THREE.Float32BufferAttribute(spread, 3));
    on.add(points);
    left = FRAMES;
  };
  const draw = () => {
    if (!points || !left) return;
    left -= 1;
    points.rotation.y += 0.05;
    points.position.y += 0.01;
    points.material.opacity = left / FRAMES;
    if (left) return;
    on.remove(points);
    points.position.y = 0;
  };
  // The first look is not news; only a use after it is.
  const seen = (used: number) => {
    if (before !== undefined && used > before) burst();
    before = used;
  };
  const dispose = () => {
    points?.geometry.dispose();
    points?.material.dispose();
  };
  return { seen, draw, dispose, lit: () => left > 0 };
}
