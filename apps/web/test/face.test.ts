import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import * as THREE from 'three';
import { face } from '../src/face.ts';

describe('a face', () => {
  const made = () => {
    const body = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial());
    const it_ = face(body);
    const parts = body.getObjectByName('face')?.children ?? [];
    return { body, ...it_, look: () => [parts[0]?.scale.y, parts[2]?.rotation.z, parts[2]?.scale.y] };
  };
  it('smiles, frowns or rests with the mood, and is content when it has none', () => {
    const { feel, look } = made();
    feel('sad');
    assert.deepEqual(look(), [0.8, 0, 1]);
    feel('tired');
    assert.deepEqual(look(), [0.25, Math.PI, 0.1]);
    feel();
    assert.deepEqual(look(), [1, Math.PI, 0.4]);
    feel('puzzled');
    assert.deepEqual(look(), [1, Math.PI, 0.4]);
  });
  it('hides when a model brings its own', () => {
    const { body, draw } = made();
    body.material.visible = false;
    draw();
    assert.equal(body.getObjectByName('face')?.visible, false);
  });
});
