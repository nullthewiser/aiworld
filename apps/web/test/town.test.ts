import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import * as THREE from 'three';
import { sceneFor } from '@creature/domain';
import level from '../../../levels/town.json' with { type: 'json' };
import type { Renderer } from '../src/town.ts';

const { createTown } = await import('../src/town.ts');

/** Draws nothing; remembers the scene and camera, and runs a frame when asked. */
function stand() {
  const canvas = document.createElement('canvas');
  canvas.setPointerCapture = () => undefined;
  canvas.releasePointerCapture = () => undefined;
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 300 }) as DOMRect;
  let loop: (() => void) | null = null;
  const seen: { scene?: THREE.Scene; camera?: THREE.Camera; disposed: boolean } = { disposed: false };
  const renderer = {
    domElement: canvas,
    setSize: () => undefined,
    setAnimationLoop: (f: (() => void) | null) => { loop = f; },
    render: (scene: THREE.Scene, camera: THREE.Camera) => { seen.scene = scene; seen.camera = camera; camera.updateMatrixWorld(); scene.updateMatrixWorld(); },
    dispose: () => { seen.disposed = true; },
  } as unknown as Renderer;
  return { renderer, canvas, seen, frames: (n: number) => { for (let i = 0; i < n; i++) loop?.(); } };
}
/** The first thing in the scene with that shape. */
function shape(scene: THREE.Scene, type: string): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const solid = (c: THREE.Object3D): c is THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> => c.type === 'Mesh' && (c as unknown as { geometry: THREE.BufferGeometry }).geometry.type === type;
  const found = scene.children.find(solid);
  assert.ok(found, type);
  return found;
}

const host = () => { const el = document.createElement('div'); Object.defineProperty(el, 'clientWidth', { value: 400 }); return el; };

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
    assert.equal(drawn, 121);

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
