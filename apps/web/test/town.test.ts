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
  const frames = (n: number, ms = 1000 / 60) => { for (let i = 0; i < n; i++) { now += ms; loop?.(now); } };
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

describe('town', () => {

  it('walks the animal to where its action happens and changes with the weather', async () => {
    const gpu = stand();
    const chosen: { place?: string } = {};
    let drawn = 0;
    const town = await createTown(host(), { places: structuredClone(level.places), editing: false, target: () => chosen.place, drawn: () => { drawn++; } }, () => gpu.renderer);
    gpu.frames(1);
    const { scene } = gpu.seen;
    assert.ok(scene);
    const animal = shape(scene, 'SphereGeometry');
    const start = animal.position.clone();
    chosen.place = 'pond';
    gpu.frames(120);
    assert.ok(Math.hypot(animal.position.x - start.x, animal.position.z - start.z) > 2, 'it walked');
    assert.equal(drawn, gpu.seen.drawn);
    assert.ok(drawn > 100, `drew ${drawn}`);

    town.setColor('#123456');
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
    const town = await createTown(host(), { places, editing: true, target: () => undefined, drawn: () => undefined }, () => gpu.renderer);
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

describe('town timing and screen', () => {
  /** Where the animal is after `seconds` of walking on a screen that refreshes `hz` times a second. */
  async function walked(hz: number, seconds: number) {
    const gpu = stand();
    const town = await createTown(host(), { places: structuredClone(level.places), editing: false, target: () => 'pond', drawn: () => undefined }, () => gpu.renderer);
    gpu.frames(1, 1000 / hz);
    gpu.frames(hz * seconds, 1000 / hz);
    assert.ok(gpu.seen.scene);
    const { position } = shape(gpu.seen.scene, 'SphereGeometry');
    town.dispose();
    return position.clone();
  }

  for (const hz of [30, 120, 144]) {
    it(`walks as far in a second at ${hz} Hz as at 60 Hz`, async () => {
      assert.ok((await walked(hz, 1)).distanceTo(await walked(60, 1)) < 0.15);
    });
  }

  it('does not jump across town after a long pause', async () => {
    const gpu = stand();
    const town = await createTown(host(), { places: structuredClone(level.places), editing: false, target: () => 'pond', drawn: () => undefined }, () => gpu.renderer);
    gpu.frames(1);
    assert.ok(gpu.seen.scene);
    const animal = shape(gpu.seen.scene, 'SphereGeometry');
    const before = animal.position.clone();
    gpu.frames(1, 60_000);
    assert.ok(animal.position.distanceTo(before) < 1);
    town.dispose();
  });

  it('draws at most 60 times a second while walking and 20 while standing still', async () => {
    const gpu = stand();
    const chosen: { place?: string } = { place: 'pond' };
    const town = await createTown(host(), { places: structuredClone(level.places), editing: false, target: () => chosen.place, drawn: () => undefined }, () => gpu.renderer);
    gpu.frames(1);
    gpu.seen.drawn = 0;
    gpu.frames(120, 1000 / 120);
    assert.ok(gpu.seen.drawn >= 59 && gpu.seen.drawn <= 61, `walking drew ${gpu.seen.drawn}`);
    gpu.frames(600); // arrives, stops, settles
    gpu.seen.drawn = 0;
    gpu.frames(60);
    assert.ok(gpu.seen.drawn >= 19 && gpu.seen.drawn <= 21, `standing drew ${gpu.seen.drawn}`);
    town.dispose();
  });
});

describe('town on a screen', () => {
  it('draws at the screen pixel density, capped at two, and follows the window size', async () => {
    for (const [device, used] of [[undefined, 1], [1, 1], [1.5, 1.5], [3, 2]] as const) {
      Object.defineProperty(globalThis, 'devicePixelRatio', { value: device, configurable: true });
      const gpu = stand();
      const element = host();
      const town = await createTown(element, { places: structuredClone(level.places), editing: false, target: () => undefined, drawn: () => undefined }, () => gpu.renderer);
      assert.equal(gpu.seen.ratio, used);
      Object.defineProperty(element, 'clientWidth', { value: 900, configurable: true });
      globalThis.dispatchEvent(new UIEvent('resize'));
      assert.deepEqual(gpu.seen.size, [900, 300]);
      gpu.frames(1);
      assert.equal((gpu.seen.camera as THREE.PerspectiveCamera).aspect, 3);
      town.dispose();
      Object.defineProperty(element, 'clientWidth', { value: 500, configurable: true });
      globalThis.dispatchEvent(new UIEvent('resize'));
      assert.deepEqual(gpu.seen.size, [900, 300]);
    }
  });

  it('frees every shape and material when it goes', async () => {
    const gpu = stand();
    const town = await createTown(host(), { places: structuredClone(level.places), editing: false, target: () => undefined, drawn: () => undefined }, () => gpu.renderer);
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
