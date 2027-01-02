// The body that stands where the physics ball is. Which model a species uses is data, in apps/web/src/characters.json.
import * as THREE from 'three';

/** `moods` names the clip to stand in for each feeling; without one they stand as usual. */
export interface Look { model: string; size: number; idle: string; walk: string; moods?: Record<string, string> }

const STEP = 1 / 60;
// The ball's radius: models stand with their feet where the ball touches the ground.
const FEET = -0.8;

export function actor(ball: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>, load: (name: string) => Promise<THREE.Object3D | undefined>) {
  let worn: { body: THREE.Object3D; mixer: THREE.AnimationMixer; idle?: THREE.AnimationAction; walk?: THREE.AnimationAction; walking?: boolean } | undefined;
  let wanted: Look | undefined;

  const wear = async (look: Look | undefined) => {
    wanted = look;
    const body = look ? await load(look.model) : undefined;
    // Another look was asked for while this one was loading.
    if (wanted !== look) return;
    if (worn) ball.remove(worn.body);
    worn = undefined;
    ball.material.visible = !body;
    if (!look || !body) return;
    body.scale.setScalar(look.size);
    body.position.y = FEET;
    ball.add(body);
    const mixer = new THREE.AnimationMixer(body);
    const action = (name: string) => {
      const clip = THREE.AnimationClip.findByName(body.animations, name);
      return clip ? mixer.clipAction(clip) : undefined;
    };
    worn = { body, mixer, idle: action(look.idle), walk: action(look.walk) };
  };

  /** One frame: walk and face the way it is going, or stand. */
  const move = (x: number, z: number) => {
    if (!worn) return;
    const walking = Math.hypot(x, z) > 0.5;
    if (walking) worn.body.rotation.y = Math.atan2(x, z);
    if (walking !== worn.walking) {
      (walking ? worn.idle : worn.walk)?.stop();
      (walking ? worn.walk : worn.idle)?.play();
      worn.walking = walking;
    }
    worn.mixer.update(STEP);
  };
  return { wear, move };
}
