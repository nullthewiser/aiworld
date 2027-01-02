import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import * as THREE from 'three';
import { sceneFor } from '@creature/domain';
import level from '../../../levels/town.json' with { type: 'json' };
import type { Renderer } from '../src/town.ts';
import type { Sample } from '../src/perf.ts';

const { createTown } = await import('../src/town.ts');

/** Draws nothing; remembers the scene and camera, and runs a frame when asked. */
function stand() {
  const canvas = document.createElement('canvas');
  canvas.setPointerCapture = () => undefined;
  canvas.releasePointerCapture = () => undefined;
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 300 }) as DOMRect;
  let loop: ((time: number) => void) | null = null;
  let now = 1000;
  const seen: { scene?: THREE.Scene; camera?: THREE.Camera; disposed: boolean; drawn: number; ratio?: number; size?: [number, number] } = { disposed: false, drawn: 0 };
  const renderer = {
    domElement: canvas,
    setSize: (width: number, height: number) => { seen.size = [width, height]; },
    setPixelRatio: (ratio: number) => { seen.ratio = ratio; },
    setAnimationLoop: (f: ((time: number) => void) | null) => { loop = f; },
    render: (scene: THREE.Scene, camera: THREE.Camera) => { seen.drawn++; seen.scene = scene; seen.camera = camera; camera.updateMatrixWorld(); scene.updateMatrixWorld(); },
    dispose: () => { seen.disposed = true; },
  } as unknown as Renderer;
  /** Runs `n` screen refreshes, `ms` apart. */
  const frames = (n: number, ms = 1000 / 60) => { for (let i = 0; i < n; i++) loop?.(now += ms); };
  return { renderer, canvas, seen, frames, running: () => !!loop };
}
/** The first thing in the scene with that shape. */
function shape(scene: THREE.Scene, type: string): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const solid = (c: THREE.Object3D): c is THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> => c.type === 'Mesh' && (c as unknown as { geometry: THREE.BufferGeometry }).geometry.type === type;
  const found = scene.children.find(solid);
  assert.ok(found, type);
  return found;
}

const host = () => { const el = document.createElement('div'); Object.defineProperty(el, 'clientWidth', { value: 400, configurable: true }); return el; };

const isCone = (c: THREE.Object3D): c is THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> =>
  c.type === 'Mesh' && (c as unknown as { geometry: THREE.BufferGeometry }).geometry.type === 'ConeGeometry';

describe('town', () => {

  it('walks the animal to where its action happens and changes with the weather', async () => {
    const gpu = stand();
    let drawn = 0;
    const town = await createTown(host(), { places: structuredClone(level.places), editing: false, drawn: () => { drawn++; } }, () => gpu.renderer);
    await town.setCast([{ id: 'a' }]);
    gpu.frames(1);
    const { scene } = gpu.seen;
    assert.ok(scene);
    const animal = shape(scene, 'SphereGeometry');
    const start = animal.position.clone();
    await town.setCast([{ id: 'a', place: 'pond' }]);
    gpu.frames(120);
    assert.ok(Math.hypot(animal.position.x - start.x, animal.position.z - start.z) > 2, 'it walked');
    assert.equal(drawn, gpu.seen.drawn);
    assert.ok(drawn > 100, `drew ${drawn}`);

    await town.setCast([{ id: 'a', color: '#123456' }]);
    assert.equal(animal.material.color.getHexString(), '123456');
    for (const [code, temperature, day] of [[0, 20, true], [73, -10, true], [63, 10, false], [0, 10, false]] as const) {
      town.setScene(sceneFor(code, temperature, day));
      gpu.frames(200);
      assert.ok(scene.background instanceof THREE.Color);
    }
    town.dispose();
    assert.equal(gpu.seen.disposed, true);
  });
  it('lets a landmark be dragged when editing', async () => {
    const gpu = stand();
    const places = structuredClone(level.places);
    const town = await createTown(host(), { places, editing: true, drawn: () => undefined }, () => gpu.renderer);
    gpu.frames(1);
    const { scene, camera } = gpu.seen;
    assert.ok(scene && camera);
    const marker = shape(scene, 'ConeGeometry');
    const click = (at: THREE.Vector3) => {
      const p = at.clone().project(camera);
      gpu.canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: ((p.x + 1) / 2) * 400, clientY: ((1 - p.y) / 2) * 300 }));
    };
    click(new THREE.Vector3(0, 40, 0)); // sky: nothing to pick
    click(marker.position);
    const gizmo = scene.children.find((c) => 'controls' in c) as unknown as { controls: { object?: THREE.Object3D; dispatchEvent: (e: object) => void } };
    assert.equal(gizmo.controls.object, marker);
    marker.position.set(3.4, 1, -2.6);
    gizmo.controls.dispatchEvent({ type: 'objectChange' });
    gizmo.controls.dispatchEvent({ type: 'dragging-changed', value: true });
    assert.deepEqual([places[0]?.x, places[0]?.z], [3, -3]);
    town.dispose();
  });
});

describe('town models', () => {
  it('dresses places and scenery with models, reading each file once', async () => {
    const gpu = stand();
    const read: string[] = [];
    const load = (url: string) => {
      read.push(url);
      return url.endsWith('gone') ? Promise.reject(new Error('missing')) : Promise.resolve(new THREE.Group());
    };
    const places = [{ name: 'lodge', x: 4, z: 5, color: '#fff', model: 'house', size: 2 }, { name: 'pond', x: 0, z: 0, color: '#fff', model: 'gone' }, { name: 'dam', x: 1, z: 1, color: '#fff', model: 'house' }];
    const scenery = [{ model: 'house', x: 1, z: 2, turn: 90, size: 3 }, { model: 'house', x: -1, z: -2 }, { model: 'gone', x: 0, z: 0 }];
    const town = await createTown(host(), { places, scenery, models: 'm/', load, editing: false, drawn: () => undefined }, () => gpu.renderer);
    gpu.frames(1);
    const { scene } = gpu.seen;
    assert.ok(scene);
    assert.deepEqual([...read].sort(), ['m/gone', 'm/house']);
    const props = scene.children.filter((c) => c.type === 'Group').map((c) => [c.position.x, c.position.z, c.scale.x]);
    assert.deepEqual(props.sort(), [[-1, -2, 1], [1, 2, 3]]);
    const cones = scene.children.filter(isCone);
    assert.deepEqual(cones.map((c) => [c.material.visible, c.children[0]?.scale.x]), [[false, 2], [true, undefined], [false, 1]]);
    town.dispose();
  });
  it('reads glTF files when no other loader is given', async () => {
    const gpu = stand();
    const file = encodeURIComponent(JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ name: 'made' }] }));
    const town = await createTown(host(), { places: [], scenery: [{ model: file, x: 0, z: 0 }], models: 'data:model/gltf+json,', editing: false, drawn: () => undefined }, () => gpu.renderer);
    gpu.frames(1);
    assert.ok(gpu.seen.scene?.getObjectByName('made'));
    town.dispose();
  });
});

describe('town characters', () => {
  const look = { model: 'robot.glb', size: 1, idle: 'Idle', walk: 'Walk' };
  const open = async (loaded: THREE.Group[]) => {
    const gpu = stand();
    const load = (url: string) => {
      const made = new THREE.Group();
      if (url === 'm/robot.glb') loaded.push(made);
      return Promise.resolve(made);
    };
    const town = await createTown(host(), { places: structuredClone(level.places), models: 'm/', load, editing: false, drawn: () => undefined }, () => gpu.renderer);
    const present = () => { gpu.frames(1); return gpu.seen.scene?.children.filter((c) => c.name === 'character') ?? []; };
    return { gpu, town, present };
  };

  it('walks each of them to their own place in the body asked for', async () => {
    const loaded: THREE.Group[] = [];
    const { gpu, town, present } = await open(loaded);
    await town.setCast([{ id: 'a', place: 'grove', look }, { id: 'b', place: 'dam' }]);
    gpu.frames(200);
    const [a, b] = present();
    assert.ok(a && b);
    assert.ok(a.position.x < -4 && a.position.z < -2, 'went to the grove');
    assert.ok(b.position.x > 4 && b.position.z > 4, 'went to the dam');
    assert.deepEqual(a.children, loaded);
    assert.equal(a.children[0]?.castShadow, true);
    town.dispose();
  });
  it('loads a body once and lets characters leave', async () => {
    const loaded: THREE.Group[] = [];
    const { town, present } = await open(loaded);
    await town.setCast([{ id: 'a', look }, { id: 'b' }]);
    await town.setCast([{ id: 'a', look, place: 'pond' }]);
    assert.equal(loaded.length, 1);
    assert.equal(present().length, 1);
    await town.setCast([]);
    assert.equal(present().length, 0);
    town.dispose();
  });
});

const open = async (places: { editing?: boolean; probe?: (s: Sample) => void } = {}) => {
  const gpu = stand();
  const element = host();
  const town = await createTown(element, { places: structuredClone(level.places), editing: false, drawn: () => undefined, ...places }, () => gpu.renderer);
  return { gpu, element, town };
};

const isPatch = (c: THREE.Object3D) => c.type === 'Mesh' && (c as unknown as { geometry: THREE.BufferGeometry }).geometry.type === 'CircleGeometry';

describe('town wear', () => {
  it('shows trodden ground only at places that are known, wider the better they are known', async () => {
    const { gpu, town } = await open();
    const grove = level.places.find((p) => p.name === 'grove');
    assert.ok(grove);
    const patches = () => gpu.seen.scene?.children.filter((c) => isPatch(c) && c.visible) ?? [];
    gpu.frames(1);
    assert.equal(patches().length, 0);
    town.setUse({ grove: 1 });
    gpu.frames(10);
    assert.deepEqual(patches().map((c) => [c.position.x, c.position.z, c.scale.x]), [[grove.x, grove.z, 3]]);
    town.setUse({ grove: 3 });
    gpu.frames(10);
    assert.equal(patches()[0]?.scale.x, 5);
    town.dispose();
  });
});

describe('town timing', () => {
  /** Where a character is after `seconds` of walking on a screen that refreshes `hz` times a second. */
  async function walked(hz: number, seconds: number) {
    const { gpu, town } = await open();
    await town.setCast([{ id: 'a', place: 'pond' }]);
    gpu.frames(1, 1000 / hz);
    gpu.frames(hz * seconds, 1000 / hz);
    assert.ok(gpu.seen.scene);
    const { position } = shape(gpu.seen.scene, 'SphereGeometry');
    const at = position.clone();
    town.dispose();
    return at;
  }

  for (const hz of [30, 120, 144]) {
    it(`walks as far in a second at ${hz} Hz as at 60 Hz`, async () => {
      assert.ok((await walked(hz, 1)).distanceTo(await walked(60, 1)) < 0.15);
    });
  }

  it('does not jump across town after a long pause', async () => {
    const { gpu, town } = await open();
    await town.setCast([{ id: 'a', place: 'pond' }]);
    gpu.frames(1);
    assert.ok(gpu.seen.scene);
    const animal = shape(gpu.seen.scene, 'SphereGeometry');
    const before = animal.position.clone();
    gpu.frames(1, 60_000);
    assert.ok(animal.position.distanceTo(before) < 1);
    town.dispose();
  });

  it('draws at most 60 times a second while walking and 20 while standing still', async () => {
    const { gpu, town } = await open();
    await town.setCast([{ id: 'a', place: 'pond' }]);
    gpu.frames(1);
    gpu.seen.drawn = 0;
    gpu.frames(120, 1000 / 120);
    assert.ok(gpu.seen.drawn >= 59 && gpu.seen.drawn <= 61, `walking drew ${gpu.seen.drawn}`);
    gpu.frames(600);
    gpu.seen.drawn = 0;
    gpu.frames(60);
    assert.ok(gpu.seen.drawn >= 19 && gpu.seen.drawn <= 21, `standing drew ${gpu.seen.drawn}`);
    town.dispose();
  });

  it('draws every picture and says what it cost while recording', async () => {
    const samples: Sample[] = [];
    const { gpu, town } = await open({ probe: (s) => samples.push(s) });
    gpu.frames(300);
    gpu.seen.drawn = 0;
    samples.length = 0;
    gpu.frames(60);
    assert.equal(gpu.seen.drawn, 60);
    assert.equal(samples.length, 60);
    assert.ok(Math.abs((samples[1]?.interval ?? 0) - 1000 / 60) < 0.001);
    assert.deepEqual([samples[0]?.calls, samples[0]?.geometries], [0, 0]);
    town.dispose();
  });
});

describe('town on a screen', () => {
  it('draws at the screen pixel density, capped at two, and follows the window size', async () => {
    for (const [device, used] of [[undefined, 1], [1.5, 1.5], [3, 2]] as const) {
      Object.defineProperty(globalThis, 'devicePixelRatio', { value: device, configurable: true });
      const { gpu, element, town } = await open();
      assert.equal(gpu.seen.ratio, used);
      Object.defineProperty(element, 'clientWidth', { value: 900, configurable: true });
      globalThis.dispatchEvent(new UIEvent('resize'));
      assert.deepEqual(gpu.seen.size, [900, 300]);
      town.dispose();
      Object.defineProperty(element, 'clientWidth', { value: 500, configurable: true });
      globalThis.dispatchEvent(new UIEvent('resize'));
      assert.deepEqual(gpu.seen.size, [900, 300]);
    }
  });

  it('frees every shape and material when it goes', async () => {
    const { gpu, town } = await open();
    gpu.frames(1);
    const owned = new Set<THREE.BufferGeometry | THREE.Material>();
    gpu.seen.scene?.traverse((part) => {
      const mesh = part as Partial<THREE.Mesh>;
      if (mesh.geometry) owned.add(mesh.geometry);
      if (mesh.material) [mesh.material].flat().forEach((m) => owned.add(m));
    });
    let freed = 0;
    for (const item of owned) item.addEventListener('dispose' as never, () => { freed++; });
    town.dispose();
    assert.ok(owned.size > 5);
    assert.equal(freed, owned.size);
    assert.equal(gpu.running(), false);
  });
});

describe('town devices', () => {
  const put = (on: object, name: string, value: unknown) => {
    const before = Object.getOwnPropertyDescriptor(on, name);
    Object.defineProperty(on, name, { configurable: true, value });
    return () => { if (before) Object.defineProperty(on, name, before); else Reflect.deleteProperty(on, name); };
  };
  const pictured = async (renderer: Renderer, more: object = {}) =>
    createTown(host(), { places: structuredClone(level.places), editing: false, drawn: () => undefined, ...more }, () => renderer);

  it('turns the view with the right stick, and ignores one resting near the middle', async () => {
    let tilt = 0.1;
    const undo = put(navigator, 'getGamepads', () => [null, { axes: [0, 0, tilt] }]);
    const gpu = stand();
    const town = await pictured(gpu.renderer);
    gpu.frames(1);
    const still = gpu.seen.camera?.position.clone();
    assert.ok(still);
    tilt = 1;
    gpu.frames(30);
    assert.ok((gpu.seen.camera?.position.distanceTo(still) ?? 0) > 5);
    town.dispose();
    undo();
  });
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
    const xr = { enabled: false, setSession: (s: unknown) => { entered = s; return Promise.resolve(); } };
    let enter: (() => Promise<void>) | undefined;
    const town = await pictured(Object.assign(gpu.renderer, { xr }), { vr: (go: () => Promise<void>) => { enter = go; } });
    await new Promise((resolve) => { setImmediate(resolve); });
    await enter?.();
    assert.deepEqual([xr.enabled, sessions, entered], [true, ['immersive-vr'], 'immersive-vr']);
    town.dispose();
    undo();
  });
  it('records what the graphics card says each picture cost', async () => {
    const samples: Sample[] = [];
    const gpu = stand();
    const info = { render: { calls: 7, triangles: 900 }, memory: { geometries: 3, textures: 2 } };
    const town = await pictured(Object.assign(gpu.renderer, { info }) as Renderer, { probe: (s: Sample) => { samples.push(s); } });
    gpu.frames(2);
    assert.deepEqual([samples[0]?.calls, samples[0]?.triangles, samples[0]?.textures], [7, 900, 2]);
    town.dispose();
  });
});
