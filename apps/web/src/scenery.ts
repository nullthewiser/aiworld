// Scenery repeats a few models many times, so the graphics card is handed each shape once with every place it stands.
import * as THREE from 'three';
import type { Prop } from './town.ts';

const meshes = (model: THREE.Object3D): THREE.Mesh[] => {
  const found: THREE.Mesh[] = [];
  model.traverse((part) => { if (part instanceof THREE.Mesh) found.push(part as THREE.Mesh); });
  return found;
};

// Bones and shape keys move each copy by itself, and an empty model has nothing to share.
function shares(parts: THREE.Mesh[]): boolean {
  return parts.length > 0 && parts.every((m) => !(m instanceof THREE.SkinnedMesh) && !m.morphTargetInfluences);
}

function stand(made: THREE.Object3D, prop: Prop): THREE.Object3D {
  made.position.set(prop.x, 0, prop.z);
  made.rotation.y = THREE.MathUtils.degToRad(prop.turn ?? 0);
  made.scale.setScalar(prop.size ?? 1);
  made.updateMatrixWorld(true);
  return made;
}

/** One model at every spot it is used: what to draw, and the room each copy takes up. */
export function placed(model: THREE.Object3D, props: Prop[]): { drawn: THREE.Object3D[]; boxes: THREE.Box3[] } {
  const parts = meshes(model);
  if (!shares(parts)) {
    const drawn = props.map((prop) => stand(model.clone(), prop));
    return { drawn, boxes: drawn.map((made) => new THREE.Box3().setFromObject(made)) };
  }
  // A clone shares its shapes and materials, and is moved to each spot to read where every part ends up.
  const scratch = model.clone();
  const shapes = meshes(scratch).map((part) => {
    const many = new THREE.InstancedMesh(part.geometry, part.material, props.length);
    many.castShadow = many.receiveShadow = true;
    return { part, many };
  });
  const boxes = props.map((prop, i) => {
    stand(scratch, prop);
    for (const { part, many } of shapes) many.setMatrixAt(i, part.matrixWorld);
    return new THREE.Box3().setFromObject(scratch);
  });
  const drawn = shapes.map(({ many }) => many);
  return { drawn, boxes };
}
