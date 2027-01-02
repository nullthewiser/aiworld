// The characters in the town: a physics ball each, which walks to its place and wears a body.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { actor, type Look } from './actor.ts';
import { face } from './face.ts';
import { free } from './free.ts';
import { sparkle } from './sparkle.ts';

export interface Character { id: string; place?: string; color?: string; /** A pack body chosen for them. */ body?: string; look?: Look; /** 1 is full size. */ size?: number; /** Abilities used so far: one more shows a sparkle. */ power?: number; mood?: string }
interface Spot { name: string; x: number; z: number }
/** The next point to head for on the way somewhere. */
export type Route = (from: { x: number; z: number }, to: { x: number; z: number }) => { x: number; z: number };
const straight: Route = (_, to) => to;

const FUR = '#6b4226';

function member(scene: THREE.Scene, world: RAPIER.World, load: (name: string) => Promise<THREE.Object3D | undefined>, turn: number) {
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.8), new THREE.MeshStandardMaterial({ color: FUR }));
  ball.name = 'character';
  ball.castShadow = true;
  scene.add(ball);
  // Side by side, so a household does not start on top of itself.
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(turn * 2, 3, 0));
  world.createCollider(RAPIER.ColliderDesc.ball(0.8), body);
  const skin = actor(ball, load);
  let target: string | undefined;
  let worn: Look | undefined;
  const light = sparkle(ball);
  const features = face(ball);

  const become = async (c: Character) => {
    target = c.place;
    light.seen(c.power ?? 0);
    features.feel(c.mood);
    ball.material.color.set(c.color ?? FUR);
    ball.scale.setScalar(c.size ?? 1);
    if (c.look?.model === worn?.model && c.look?.idle === worn?.idle) return;
    worn = c.look;
    await skin.wear(c.look);
  };
  const walk = (places: Spot[], route: Route) => {
    const to = places.find((p) => p.name === target);
    if (!to) return;
    const at = body.translation();
    const next = route(at, to);
    const dx = next.x - at.x, dz = next.z - at.z;
    const speed = Math.hypot(to.x - at.x, to.z - at.z) > 2.5 ? 6 / (Math.hypot(dx, dz) || 1) : 0;
    body.setLinvel({ x: dx * speed, y: body.linvel().y, z: dz * speed }, true);
  };
  const draw = () => {
    ball.position.copy(body.translation());
    // A smaller one still stands on the ground.
    ball.position.y -= (1 - ball.scale.y) * 0.8;
    const speed = body.linvel();
    skin.move(speed.x, speed.z);
    light.draw();
    features.draw();
  };
  const leave = () => {
    scene.remove(ball);
    world.removeRigidBody(body);
    free(ball);
    light.dispose();
  };
  /** Walking or lit up, so worth drawing smoothly. */
  const busy = () => {
    const { x, z } = body.linvel();
    return light.lit() || Math.hypot(x, z) > 0.1;
  };
  return { become, walk, draw, leave, busy };
}

export function cast(scene: THREE.Scene, world: RAPIER.World, load: (name: string) => Promise<THREE.Object3D | undefined>) {
  const members = new Map<string, ReturnType<typeof member>>();

  /** Who is in the town now. Anyone not listed leaves. */
  const set = async (characters: Character[]) => {
    for (const [id, m] of members) {
      if (characters.some((c) => c.id === id)) continue;
      m.leave();
      members.delete(id);
    }
    await Promise.all(characters.map((c, i) => {
      const m = members.get(c.id) ?? member(scene, world, load, i);
      members.set(c.id, m);
      return m.become(c);
    }));
  };
  const walk = (places: Spot[], route: Route = straight) => { for (const m of members.values()) m.walk(places, route); };
  const draw = () => { for (const m of members.values()) m.draw(); };
  const busy = () => [...members.values()].some((m) => m.busy());
  return { set, walk, draw, busy };
}
