import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import * as THREE from 'three';
import { sceneFor } from '@creature/domain';
import level from '../../../levels/town.json' with { type: 'json' };
import type { Renderer } from '../src/town.ts';
import type { ActionName } from '@creature/core';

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

describe('town', () => {
  const host = () => { const el = document.createElement('div'); Object.defineProperty(el, 'clientWidth', { value: 400 }); return el; };

  it('walks the animal to where its action happens and changes with the weather', async () => {
    const gpu = stand();
    const chosen: { action?: ActionName } = {};
    let drawn = 0;
    const town = await createTown(host(), { places: structuredClone(level.places), editing: false, target: () => chosen.action, drawn: () => { drawn++; } }, () => gpu.renderer);
    gpu.frames(1);
    const { scene } = gpu.seen;
    assert.ok(scene);
    const animal = shape(scene, 'SphereGeometry');
    const start = animal.position.clone();
    chosen.action = 'swim';
    gpu.frames(120);
    assert.ok(Math.hypot(animal.position.x - start.x, animal.position.z - start.z) > 2, 'it walked');
    assert.equal(drawn, 121);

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
