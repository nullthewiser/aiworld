import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import * as THREE from 'three';
import { face } from '../src/face.ts';

describe('a face', () => {
  it('smiles, frowns and closes its eyes with the mood', () => {
    const body = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>(new THREE.SphereGeometry(0.8), new THREE.MeshStandardMaterial());
    const made = face(body);
    const parts = body.getObjectByName('face')?.children ?? [];
    const shown = (mood?: string) => { made.feel(mood); return [parts[2]?.rotation.z, parts[2]?.scale.y, parts[0]?.scale.y]; };
    assert.deepEqual(shown('happy'), [Math.PI, 1, 1]);
    assert.deepEqual(shown('sad'), [0, 1, 0.8]);
    assert.deepEqual(shown('tired'), [Math.PI, 0.1, 0.25]);
    assert.deepEqual(shown('puzzled'), shown('content'));
    assert.deepEqual(shown(), shown('content'));
    body.material.visible = false;
    made.draw();
    assert.equal(body.getObjectByName('face')?.visible, false);
  });
});
