import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import * as THREE from 'three';
import { actor } from '../src/actor.ts';

const look = { model: 'robot', size: 0.5, idle: 'Idle', walk: 'Walk' };
const ball = () => new THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>(new THREE.SphereGeometry(0.8), new THREE.MeshStandardMaterial());
/** A body whose two clips move it to different heights, so a test can tell which one plays. */
function model(): THREE.Object3D {
  const body = new THREE.Group();
  const part = new THREE.Object3D();
  part.name = 'part';
  body.add(part);
  const at = (name: string, y: number) => new THREE.AnimationClip(name, 1, [new THREE.VectorKeyframeTrack('part.position', [0, 1], [0, y, 0, 0, y, 0])]);
  body.animations = [at('Idle', 1), at('Walk', 2)];
  return body;
}
const height = (b: THREE.Object3D) => b.getObjectByName('part')?.position.y;

describe('actor', () => {
  it('stands on the ground in place of the ball, then walks facing the way it goes', async () => {
    const mesh = ball();
    const made = model();
    const a = actor(mesh, () => Promise.resolve(made));
    a.move(1, 1);
    await a.wear(look);
    assert.deepEqual([mesh.material.visible, made.position.y, made.scale.x], [false, -0.8, 0.5]);
    a.move(0, 0);
    assert.equal(height(made), 1);
    a.move(3, 0);
    assert.equal(height(made), 2);
    assert.equal(made.rotation.y, Math.PI / 2);
    a.move(0, 0);
    assert.equal(height(made), 1);
    assert.equal(made.rotation.y, Math.PI / 2, 'keeps facing when it stops');
  });
  it('shows the ball again without a look, or when the model is missing', async () => {
    const mesh = ball();
    const made = model();
    const a = actor(mesh, (name) => Promise.resolve(name === 'robot' ? made : undefined));
    await a.wear(look);
    await a.wear({ ...look, model: 'gone' });
    assert.deepEqual([mesh.material.visible, mesh.children.length], [true, 0]);
    await a.wear(look);
    await a.wear(undefined);
    assert.deepEqual([mesh.material.visible, mesh.children.length], [true, 0]);
  });
  it('keeps the latest look when an earlier model arrives late', async () => {
    const mesh = ball();
    const first = model(), second = model();
    const gate = new EventTarget();
    const slow = new Promise<THREE.Object3D>((done) => { gate.addEventListener('ready', () => { done(first); }); });
    const a = actor(mesh, (name) => name === 'slow' ? slow : Promise.resolve(second));
    const early = a.wear({ ...look, model: 'slow' });
    await a.wear({ ...look, model: 'quick', idle: 'none', walk: 'none' });
    gate.dispatchEvent(new Event('ready'));
    await early;
    assert.deepEqual(mesh.children, [second]);
    a.move(3, 0);
  });
});
