// In a headset, point at the ground and pinch, or pull the trigger, to stand there. WebXR reports both as "select",
// so hands and controllers work alike. three.js draws the hands.
import * as THREE from 'three';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';

const REACH = 3;
const PAIR = [0, 1];

export function hands(xr: THREE.WebXRManager, { scene, camera, ground }: { scene: THREE.Scene; camera: THREE.Camera; ground: THREE.Object3D }): void {
  // Moving the rig moves the player: the headset itself decides where the camera is inside it.
  const rig = new THREE.Group();
  rig.add(camera);
  scene.add(rig);
  const models = new XRHandModelFactory();
  const ray = new THREE.Raycaster();
  for (const i of PAIR) {
    const pointer = xr.getController(i);
    const beam = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -REACH)]);
    pointer.add(new THREE.Line(beam));
    pointer.addEventListener('select', () => {
      ray.setFromXRController(pointer);
      const [hit] = ray.intersectObject(ground);
      // Where they are looking from stays over the spot, however far they have walked in the room.
      if (hit) rig.position.set(hit.point.x - camera.position.x, 0, hit.point.z - camera.position.z);
    });
    const hand = xr.getHand(i);
    hand.add(models.createHandModel(hand, 'spheres'));
    rig.add(pointer, hand);
  }
  // Back on the screen, the view is where it was.
  xr.addEventListener('sessionend', () => { rig.position.set(0, 0, 0); });
}
