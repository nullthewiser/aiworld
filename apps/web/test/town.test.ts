import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import * as THREE from 'three';
import { sceneFor } from '@creature/domain';
import level from '../../../levels/town.json' with { type: 'json' };
import type { Sample } from '../src/perf.ts';

const { createTown } = await import('../src/town.ts');
const { host, stand } = await import('./stage.ts');

/** The first thing in the scene with that shape. */
function shape(scene: THREE.Scene, type: string): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const solid = (c: THREE.Object3D): c is THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> => c.type === 'Mesh' && (c as unknown as { geometry: THREE.BufferGeometry }).geometry.type === type;
  const found = scene.children.find(solid);
  assert.ok(found, type);
  return found;
}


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
    assert.deepEqual(read.toSorted((a, b) => a.localeCompare(b)), ['m/gone', 'm/house']);
    // A model with no shapes is copied as it is.
    const props = scene.children.filter((c) => c.type === 'Group').map((c) => [c.position.x, c.position.z, c.scale.x]);
    assert.deepEqual(props.toSorted((a, b) => (a[0] ?? 0) - (b[0] ?? 0)), [[-1, -2, 1], [1, 2, 3]]);
    const cones = scene.children.filter(isCone);
    assert.deepEqual(cones.map((c) => [c.material.visible, c.children[0]?.scale.x]), [[false, 2], [true, undefined], [false, 1]]);
    town.dispose();
  });
  it('draws a repeated model once, standing at every spot', async () => {
    const gpu = stand();
    const load = () => Promise.resolve(new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshStandardMaterial())));
    const scenery = [{ model: 'rock', x: 3, z: 4, size: 2 }, { model: 'rock', x: -5, z: 6, turn: 90 }];
    const town = await createTown(host(), { places: [], scenery, models: 'm/', load, editing: false, drawn: () => undefined }, () => gpu.renderer);
    gpu.frames(1);
    const many = gpu.seen.scene?.children.filter((c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh) ?? [];
    assert.deepEqual(many.map((m) => [m.count, m.castShadow]), [[2, true]]);
    const spot = (i: number) => {
      const matrix = new THREE.Matrix4();
      many[0]?.getMatrixAt(i, matrix);
      const at = new THREE.Vector3(), turned = new THREE.Quaternion(), size = new THREE.Vector3();
      matrix.decompose(at, turned, size);
      return [at.x, at.z, Math.round(size.x), Math.round(THREE.MathUtils.radToDeg(new THREE.Euler().setFromQuaternion(turned).y))];
    };
    assert.deepEqual([spot(0), spot(1)], [[3, 4, 2, 0], [-5, 6, 1, 90]]);
    let released = false;
    many[0]?.addEventListener('dispose' as never, () => { released = true; });
    town.dispose();
    assert.ok(released);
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

describe('a simpler picture', () => {
  it('asks the graphics for one', async () => {
    const gpu = stand();
    let asked: boolean | undefined;
    const town = await createTown(host(), { places: [], editing: false, plain: true, drawn: () => undefined }, (plain) => { asked = plain; return gpu.renderer; });
    assert.equal(asked, true);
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
    assert.deepEqual(a.children.filter((c) => c.name !== 'face'), loaded);
    assert.equal(a.children.find((c) => c.name !== 'face')?.castShadow, true);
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
