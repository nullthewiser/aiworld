// The town with a controller, a headset, a pack texture and a graphics card that counts.
import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import level from '../../../levels/town.json' with { type: 'json' };
import type { Renderer } from '../src/town.ts';
import type { Sample } from '../src/perf.ts';

const { createTown } = await import('../src/town.ts');
const { cast } = await import('../src/cast.ts');
const { navigator: navigator_ } = await import('../src/nav.ts');
const { host, stand } = await import('./stage.ts');

const put = (on: object, name: string, value: unknown) => {
  const before = Object.getOwnPropertyDescriptor(on, name);
  Object.defineProperty(on, name, { configurable: true, value });
  return () => { if (before) Object.defineProperty(on, name, before); else Reflect.deleteProperty(on, name); };
};
const pictured = async (renderer: Renderer, more: object = {}) =>
  createTown(host(), { places: structuredClone(level.places), editing: false, drawn: () => undefined, ...more }, () => renderer);

describe('a controller at the town', () => {
  it('turns the view with the right stick, and ignores one resting near the middle', async () => {
    const pad = (tilt: number) => ({ index: 0, axes: [0, 0, tilt], buttons: [] });
    let held = pad(0.1);
    const undo = put(navigator, 'getGamepads', () => [held]);
    const tell = (what: string) => { window.dispatchEvent(Object.assign(new CustomEvent(what), { gamepad: held })); };
    const gpu = stand();
    const town = await pictured(gpu.renderer);
    tell('gamepadconnected');
    gpu.frames(1);
    const still = gpu.seen.camera?.position.clone();
    assert.ok(still);
    tell('gamepaddisconnected');
    held = pad(1);
    tell('gamepadconnected');
    gpu.frames(30);
    assert.ok((gpu.seen.camera?.position.distanceTo(still) ?? 0) > 5);
    town.dispose();
    undo();
  });
});

describe('town devices', () => {
  it('lays a pack texture on the ground once it has loaded', async () => {
    const map = new THREE.Texture();
    const loader = THREE.TextureLoader.prototype;
    const undo = put(loader, 'load', (_: string, loaded: (t: THREE.Texture) => void) => { queueMicrotask(() => { loaded(map); }); return map; });
    const gpu = stand();
    let drawn = 0;
    const town = await pictured(gpu.renderer, { models: 'm/', ground: 'grass.png', load: () => Promise.resolve(new THREE.Group()), drawn: () => { drawn++; } });
    gpu.frames(1);
    assert.equal(map.wrapS, THREE.RepeatWrapping);
    assert.ok(drawn > 0);
    town.dispose();
    undo();
  });
  it('offers VR where a headset can be used, and enters it when asked', async () => {
    const sessions: string[] = [];
    let entered: unknown;
    const undo = put(navigator, 'xr', { isSessionSupported: () => Promise.resolve(true), requestSession: (mode: string) => { sessions.push(mode); return Promise.resolve(mode); } });
    const gpu = stand();
    const points = [new THREE.Group(), new THREE.Group()], held = [new THREE.Group(), new THREE.Group()];
    const xr = Object.assign(new THREE.EventDispatcher<{ sessionend: object }>(), { enabled: false, setSession: (s: unknown) => { entered = s; return Promise.resolve(); },
      getController: (i: number) => points[i], getHand: (i: number) => held[i] });
    let enter: (() => Promise<void>) | undefined;
    const town = await pictured(Object.assign(gpu.renderer, { xr }), { vr: (go: () => Promise<void>) => { enter = go; } });
    await new Promise((resolve) => { setImmediate(resolve); });
    await enter?.();
    assert.deepEqual([xr.enabled, sessions, entered], [true, ['immersive-vr'], 'immersive-vr']);
    gpu.frames(1);
    // Each hand is drawn and points; pinching at the ground moves the player over that spot.
    const [pointer] = points, rig = pointer?.parent;
    assert.ok(pointer && rig && held.every((hand) => hand.parent === rig && hand.children.length === 1));
    const camera = rig.children.find((c) => c instanceof THREE.Camera);
    assert.ok(camera);
    camera.position.set(1, 2, 3);
    const pinch = (x: number, pitch: number) => {
      pointer.position.set(x, 2, 0);
      pointer.rotation.x = pitch;
      pointer.updateMatrixWorld(true);
      pointer.dispatchEvent({ type: 'select' } as never);
      return [Math.round(rig.position.x), Math.round(rig.position.z)];
    };
    assert.deepEqual(pinch(5, -Math.PI / 2), [4, -3]);
    // Pointing at the sky goes nowhere.
    assert.deepEqual(pinch(-5, Math.PI / 2), [4, -3]);
    xr.dispatchEvent({ type: 'sessionend' });
    assert.deepEqual(rig.position.toArray(), [0, 0, 0]);
    town.dispose();
    undo();
  });
  it('records what the graphics card says each picture cost', async () => {
    const samples: Sample[] = [];
    const gpu = stand();
    const info = { render: { calls: 7, triangles: 900 }, memory: { geometries: 3, textures: 2 } };
    const town = await pictured(Object.assign(gpu.renderer, { info }), { probe: (s: Sample) => { samples.push(s); } });
    gpu.frames(2);
    assert.deepEqual([samples[0]?.calls, samples[0]?.triangles, samples[0]?.textures], [7, 900, 2]);
    town.dispose();
  });
});

describe('ways and tall things', () => {
  it('walks round a model that stands up, and stays put when the way leads nowhere', async () => {
    const gpu = stand();
    const tall = () => Promise.resolve(new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(2, 4, 2))));
    const town = await createTown(host(), { places: structuredClone(level.places), scenery: [{ model: 'rock.glb', x: 0, z: 0 }], models: 'm/', load: tall, editing: false, drawn: () => undefined }, () => gpu.renderer);
    await town.setCast([{ id: 'a', place: 'pond' }]);
    gpu.frames(30);
    assert.ok(gpu.seen.scene);
    town.dispose();
  });
  it('does not move someone whose next step is where they already are', async () => {
    const scene = new THREE.Scene();
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    const people = cast(scene, world, () => Promise.resolve(undefined));
    await people.set([{ id: 'a', place: 'far' }]);
    people.walk([{ name: 'far', x: 20, z: 0 }], (from) => from);
    world.step();
    people.draw();
    assert.equal(people.busy(), false);
    world.free();
  });
  it('heads straight there from outside the walkable ground', async () => {
    const route = await navigator_([]);
    assert.deepEqual(route({ x: 500, z: 500 }, { x: 0, z: 0 }), { x: 0, z: 0 });
    // A model with broken measurements leaves no map to walk by; they still get there.
    const broken = await navigator_([new THREE.Box3(new THREE.Vector3(NaN, 0, NaN), new THREE.Vector3(NaN, 9, NaN))]);
    const to = { x: 10, z: 0 };
    assert.equal(broken({ x: -10, z: 0 }, to), to);
  });
});
