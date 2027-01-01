<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { ACTIONS, type ActionName } from '@creature/core';
import type { Scene } from '@creature/domain';
import level from '../../../levels/town.json';

const props = defineProps<{ action?: ActionName; scene?: Scene }>();
const host = ref<HTMLDivElement>();
const editing = new URLSearchParams(location.search).has('edit');
const places = structuredClone(level.places);
let stop = () => {};

function save() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ places }, null, 2)], { type: 'application/json' }));
  a.download = 'town.json';
  a.click();
}

onMounted(async () => {
  await RAPIER.init();
  if (!host.value) return;
  const width = host.value.clientWidth;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, width / 300, 0.1, 100);
  camera.position.set(0, 22, 22);
  camera.lookAt(0, 0, 0);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, 300);
  host.value.append(renderer.domElement);
  const light = new THREE.HemisphereLight(0xffffff, 0x445533, 2);
  scene.add(light);
  const mesh = (geometry: THREE.BufferGeometry, color: string) => {
    const m = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color }));
    scene.add(m);
    return m;
  };
  const ground = mesh(new THREE.BoxGeometry(30, 1, 30), '#79a35b');
  ground.position.y = -0.5;
  const markers = places.map((p) => {
    const m = mesh(new THREE.ConeGeometry(2, 2, 6), p.color);
    m.position.set(p.x, 1, p.z);
    return m;
  });

  const physics = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  physics.createCollider(RAPIER.ColliderDesc.cuboid(15, 0.5, 15).setTranslation(0, -0.5, 0));
  const body = physics.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 3, 0));
  physics.createCollider(RAPIER.ColliderDesc.ball(0.8), body);
  const animal = mesh(new THREE.SphereGeometry(0.8), '#6b4226');

  // Sky shader from three.js; colours and particles come from rules/world.json.
  const sky = new Sky();
  sky.scale.setScalar(90);
  const flakes = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 900 }, (_, i) => (i % 3 === 1 ? Math.random() * 15 : Math.random() * 30 - 15)), 3)),
    new THREE.PointsMaterial({ size: 0.15 }),
  );
  scene.add(flakes);
  flakes.visible = false;
  const stopWatching = watch(() => props.scene, (w) => {
    if (!w) return;
    (ground.material as THREE.MeshStandardMaterial).color.set(w.ground);
    light.intensity = w.light;
    const clear = w.name === 'clear' && !w.night;
    if (clear) { scene.add(sky); sky.material.uniforms.sunPosition?.value.set(0.3, 0.6, -0.5); } else scene.remove(sky);
    scene.background = new THREE.Color(w.sky);
    flakes.visible = !!w.particles;
    if (w.particles) flakes.material.color.set(w.particles);
  }, { immediate: true });

  // Camera and edit tools come from three.js addons.
  const orbit = new OrbitControls(camera, renderer.domElement);
  const gizmo = new TransformControls(camera, renderer.domElement);
  gizmo.showY = false;
  gizmo.addEventListener('dragging-changed', (e) => { orbit.enabled = !e.value; });
  gizmo.addEventListener('objectChange', () => {
    const i = markers.findIndex((m) => m === gizmo.object);
    const marker = markers[i], place = places[i];
    if (marker && place) Object.assign(place, { x: Math.round(marker.position.x), z: Math.round(marker.position.z) });
  });
  const onClick = (e: MouseEvent) => {
    const box = renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), camera);
    const hit = ray.intersectObjects(markers)[0];
    if (hit) gizmo.attach(hit.object);
  };
  if (editing) {
    scene.add(gizmo.getHelper());
    renderer.domElement.addEventListener('pointerdown', onClick);
  }

  renderer.setAnimationLoop(() => {
    const target = places.find((p) => props.action && p.name === ACTIONS[props.action].place);
    if (target) {
      const at = body.translation();
      const dx = target.x - at.x, dz = target.z - at.z;
      const length = Math.hypot(dx, dz);
      const speed = length > 2.5 ? 6 / length : 0;
      body.setLinvel({ x: dx * speed, y: body.linvel().y, z: dz * speed }, true);
    }
    physics.step();
    if (flakes.visible) {
      const p = flakes.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) < 0 ? 15 : p.getY(i) - (props.scene?.name === 'snow' ? 0.04 : 0.3));
      p.needsUpdate = true;
    }
    animal.position.copy(body.translation());
    renderer.render(scene, camera);
    if (host.value) host.value.dataset.ready = 'true';
  });
  stop = () => { stopWatching(); renderer.setAnimationLoop(null); renderer.dispose(); physics.free(); orbit.dispose(); gizmo.dispose(); };
});
onUnmounted(() => stop());
</script>

<template>
  <div ref="host" role="img" aria-label="Town" />
  <button v-if="editing" @click="save">Download town.json (click a place, drag the arrows)</button>
</template>
