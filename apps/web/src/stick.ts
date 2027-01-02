// The right stick of a controller turns the view around the town.
import { useGamepad } from '@vueuse/core';
import { effectScope } from 'vue';
import type * as THREE from 'three';

export function stick(camera: THREE.Camera): { turn: () => boolean; stop: () => void } {
  // Controllers are watched until the town is taken down.
  const watching = effectScope();
  const pads = watching.run(() => useGamepad().gamepads);
  const turn = () => {
    const tilt = pads?.value[0]?.axes[2] ?? 0;
    // Sticks rarely rest exactly in the middle.
    if (Math.abs(tilt) < 0.2) return false;
    camera.position.applyAxisAngle(camera.up, tilt * 0.03);
    camera.lookAt(0, 0, 0);
    return true;
  };
  return { turn, stop: () => { watching.stop(); } };
}
