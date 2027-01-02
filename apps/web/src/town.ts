// The 3D town: three.js draws it, Rapier moves the animal. No Vue here.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Scene } from '@creature/domain';
import { useEventListener } from '@vueuse/core';
import { pace } from './pace.ts';

export interface Place { name: string; x: number; z: number; color: string }
export interface Town {
  setScene: (scene: Scene) => void;
  setColor: (color: string) => void;
  dispose: () => void;
}
export interface TownOptions { places: Place[]; editing: boolean; target: () => string | undefined; drawn: () => void }

const HEIGHT = 300;
const FUR = '#6b4226';
/** Sharp on dense screens without drawing four or nine times the pixels. */
const SHARPEST = 2;
type Solid = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

function solid(scene: THREE.Scene, geometry: THREE.BufferGeometry, color: string): Solid {
  const m = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color }));
  scene.add(m);
  return m;
}

// Sky shader from three.js; colours and particles come from rules/world.json.
function weatherLayer(scene: THREE.Scene, ground: Solid, light: THREE.HemisphereLight) {
  const sky = new Sky();
  sky.scale.setScalar(90);
  const spread = Array.from({ length: 900 }, (_, i) => (i % 3 === 1 ? THREE.MathUtils.randFloat(0, 15) : THREE.MathUtils.randFloatSpread(30)));
  const flakes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spread, 3)), new THREE.PointsMaterial({ size: 0.15 }));
  flakes.visible = false;
  scene.add(flakes);
  let fall = 0;
  const set = (w: Scene) => {
    ground.material.color.set(w.ground);
    light.intensity = w.light;
    if (w.name === 'clear' && !w.night) {
      scene.add(sky);
      (sky.material.uniforms.sunPosition?.value as THREE.Vector3 | undefined)?.set(0.3, 0.6, -0.5);
    } else scene.remove(sky);
    scene.background = new THREE.Color(w.sky);
    flakes.visible = !!w.particles;
    if (w.particles) flakes.material.color.set(w.particles);
    fall = w.name === 'snow' ? 0.04 : 0.3;
  };
  const animate = () => {
    if (!flakes.visible) return;
    const p = flakes.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) < 0 ? 15 : p.getY(i) - fall);
    p.needsUpdate = true;
  };
  const dispose = () => {
    sky.geometry.dispose();
    sky.material.dispose();
  };
  return { set, animate, falling: () => flakes.visible, dispose };
}

// Camera and edit tools come from three.js addons. Dragging a marker moves its place.
function controls(scene: THREE.Scene, camera: THREE.Camera, canvas: HTMLCanvasElement, markers: Solid[], { places, editing, changed }: TownOptions & { changed: () => void }) {
  const orbit = new OrbitControls(camera, canvas);
  const gizmo = new TransformControls(camera, canvas);
  orbit.addEventListener('change', changed);
  gizmo.addEventListener('change', changed);
  gizmo.showY = false;
  gizmo.addEventListener('dragging-changed', (e) => { orbit.enabled = !e.value; });
  gizmo.addEventListener('objectChange', () => {
    const i = markers.findIndex((m) => m === gizmo.object);
    const marker = markers[i], place = places[i];
    if (marker && place) Object.assign(place, { x: Math.round(marker.position.x), z: Math.round(marker.position.z) });
  });
  if (editing) {
    scene.add(gizmo.getHelper());
    canvas.addEventListener('pointerdown', (e) => {
      const box = canvas.getBoundingClientRect();
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), camera);
      const hit = ray.intersectObjects(markers)[0];
      if (hit) gizmo.attach(hit.object);
    });
  }
  return () => { orbit.dispose(); gizmo.dispose(); };
}

function physicsWorld() {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.createCollider(RAPIER.ColliderDesc.cuboid(15, 0.5, 15).setTranslation(0, -0.5, 0));
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 3, 0));
  world.createCollider(RAPIER.ColliderDesc.ball(0.8), body);
  return { world, body };
}

function walk(body: RAPIER.RigidBody, target: Place) {
  const at = body.translation();
  const dx = target.x - at.x, dz = target.z - at.z;
  const length = Math.hypot(dx, dz);
  const speed = length > 2.5 ? 6 / length : 0;
  body.setLinvel({ x: dx * speed, y: body.linvel().y, z: dz * speed }, true);
}

/** What draws the picture. The browser's graphics card by default; tests pass a stand-in. */
export type Renderer = Pick<THREE.WebGLRenderer, 'domElement' | 'setSize' | 'setPixelRatio' | 'setAnimationLoop' | 'render' | 'dispose'>;

function stage(host: HTMLElement, renderer: Renderer) {
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 22, 22);
  camera.lookAt(0, 0, 0);
  const fit = () => {
    const width = host.clientWidth;
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, SHARPEST));
    renderer.setSize(width, HEIGHT);
    camera.aspect = width / HEIGHT;
    camera.updateProjectionMatrix();
  };
  fit();
  host.append(renderer.domElement);
  return { camera, renderer, fit, scene: new THREE.Scene() };
}

/** Gives the graphics card back what the town's shapes took. */
function free(scene: THREE.Scene) {
  scene.traverse((part) => {
    const { geometry, material } = part as Partial<THREE.Mesh>;
    geometry?.dispose();
    for (const m of [material ?? []].flat()) m.dispose();
  });
}

export async function createTown(host: HTMLElement, options: TownOptions, draw: () => Renderer = () => new THREE.WebGLRenderer({ antialias: true })): Promise<Town> {
  await RAPIER.init();
  const { camera, renderer, fit, scene } = stage(host, draw());
  const time = pace();
  const light = new THREE.HemisphereLight(0xffffff, 0x445533, 2);
  scene.add(light);
  const ground = solid(scene, new THREE.BoxGeometry(30, 1, 30), '#79a35b');
  ground.position.y = -0.5;
  const markers = options.places.map((p) => {
    const m = solid(scene, new THREE.ConeGeometry(2, 2, 6), p.color);
    m.position.set(p.x, 1, p.z);
    return m;
  });
  const { world, body } = physicsWorld();
  const animal = solid(scene, new THREE.SphereGeometry(0.8), FUR);
  const weather = weatherLayer(scene, ground, light);
  const disposeControls = controls(scene, camera, renderer.domElement, markers, { ...options, changed: time.wake });
  const resized = () => { fit(); time.wake(); };
  const stopResizing = useEventListener(globalThis, 'resize', resized);

  const step = () => {
    const name = options.target();
    const target = options.places.find((p) => p.name === name);
    if (target) walk(body, target);
    world.step();
    weather.animate();
  };
  const moving = () => {
    const { x, z } = body.linvel();
    return weather.falling() || Math.hypot(x, z) > 0.1;
  };

  renderer.setAnimationLoop((now) => {
    const due = time.steps(now);
    for (let i = 0; i < due; i++) step();
    if (!due || !time.show(due, moving())) return;
    animal.position.copy(body.translation());
    renderer.render(scene, camera);
    options.drawn();
  });

  return {
    setScene: (next) => { weather.set(next); time.wake(); },
    setColor: (color) => { animal.material.color.set(color); time.wake(); },
    dispose: () => {
      renderer.setAnimationLoop(null);
      stopResizing();
      disposeControls();
      free(scene);
      weather.dispose();
      renderer.dispose();
      world.free();
    },
  };
}
