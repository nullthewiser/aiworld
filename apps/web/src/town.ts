// The 3D town: three.js draws it, Rapier moves the animal. No Vue here.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Scene } from '@creature/domain';
import { actor, type Look } from './actor.ts';

export interface Place { name: string; x: number; z: number; color: string; model?: string; size?: number }
/** A ready-made model that only decorates. `turn` is in degrees. */
export interface Prop { model: string; x: number; z: number; turn?: number; size?: number }
export type LoadModel = (url: string) => Promise<THREE.Object3D>;
export interface Town {
  setScene: (scene: Scene) => void;
  setColor: (color: string) => void;
  /** Gives the character a body; without one it is a plain ball. */
  setLook: (look: Look | undefined) => Promise<void>;
  dispose: () => void;
}
export interface TownOptions {
  places: Place[];
  scenery?: Prop[];
  /** Folder the model files are served from, ending in a slash. Without it no models are loaded. */
  models?: string;
  load?: LoadModel;
  editing: boolean;
  target: () => string | undefined;
  drawn: () => void;
}

const HEIGHT = 300;
const FUR = '#6b4226';
type Solid = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

function solid(scene: THREE.Scene, geometry: THREE.BufferGeometry, color: string): Solid {
  const m = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color }));
  scene.add(m);
  return m;
}

const gltf: LoadModel = async (url) => {
  const { scene, animations } = await new GLTFLoader().loadAsync(url);
  scene.animations = animations;
  return scene;
};

// A missing or broken model leaves the plain shape in place, so content can never stop the town.
async function model(name: string | undefined, { models, load = gltf }: TownOptions): Promise<THREE.Object3D | undefined> {
  return name && models ? load(models + name).catch(() => undefined) : undefined;
}

async function dress(scene: THREE.Scene, markers: Solid[], options: TownOptions) {
  // Each file is read once; every use of it is a copy.
  const read = new Map<string | undefined, Promise<THREE.Object3D | undefined>>();
  const copy = async (name: string | undefined) => {
    const first = read.get(name) ?? model(name, options);
    read.set(name, first);
    return (await first)?.clone();
  };
  await Promise.all(options.places.map(async (place, i) => {
    const marker = markers[i], made = await copy(place.model);
    if (!marker || !made) return;
    made.position.y = -marker.position.y;
    made.scale.setScalar(place.size ?? 1);
    marker.add(made);
    marker.material.visible = false;
  }));
  await Promise.all((options.scenery ?? []).map(async (prop) => {
    const made = await copy(prop.model);
    if (!made) return;
    made.position.set(prop.x, 0, prop.z);
    made.rotation.y = THREE.MathUtils.degToRad(prop.turn ?? 0);
    made.scale.setScalar(prop.size ?? 1);
    scene.add(made);
  }));
}

// Sky shader from three.js; colours and particles come from rules/world.json.
function weatherLayer(scene: THREE.Scene, ground: Solid, light: THREE.HemisphereLight) {
  const sky = new Sky();
  sky.scale.setScalar(90);
  const spread = Array.from({ length: 900 }, (_, i) => (i % 3 === 1 ? Math.random() * 15 : Math.random() * 30 - 15));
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
  return { set, animate };
}

// Camera and edit tools come from three.js addons. Dragging a marker moves its place.
function controls(scene: THREE.Scene, camera: THREE.Camera, canvas: HTMLCanvasElement, markers: Solid[], { places, editing }: TownOptions) {
  const orbit = new OrbitControls(camera, canvas);
  const gizmo = new TransformControls(camera, canvas);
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
      const hit = ray.intersectObjects(markers, false)[0];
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
export type Renderer = Pick<THREE.WebGLRenderer, 'domElement' | 'setSize' | 'setAnimationLoop' | 'render' | 'dispose'>;

function stage(host: HTMLElement, renderer: Renderer) {
  const width = host.clientWidth;
  const camera = new THREE.PerspectiveCamera(50, width / HEIGHT, 0.1, 100);
  camera.position.set(0, 22, 22);
  camera.lookAt(0, 0, 0);
  renderer.setSize(width, HEIGHT);
  host.append(renderer.domElement);
  return { camera, renderer, scene: new THREE.Scene() };
}

export async function createTown(host: HTMLElement, options: TownOptions, draw: () => Renderer = () => new THREE.WebGLRenderer({ antialias: true })): Promise<Town> {
  await RAPIER.init();
  const { camera, renderer, scene } = stage(host, draw());
  const light = new THREE.HemisphereLight(0xffffff, 0x445533, 2);
  scene.add(light);
  const ground = solid(scene, new THREE.BoxGeometry(30, 1, 30), '#79a35b');
  ground.position.y = -0.5;
  const markers = options.places.map((p) => {
    const m = solid(scene, new THREE.ConeGeometry(2, 2, 6), p.color);
    m.position.set(p.x, 1, p.z);
    return m;
  });
  await dress(scene, markers, options);
  const { world, body } = physicsWorld();
  const animal = solid(scene, new THREE.SphereGeometry(0.8), FUR);
  const weather = weatherLayer(scene, ground, light);
  const body3d = actor(animal, (name) => model(name, options));
  const disposeControls = controls(scene, camera, renderer.domElement, markers, options);

  renderer.setAnimationLoop(() => {
    const name = options.target();
    const target = options.places.find((p) => p.name === name);
    if (target) walk(body, target);
    world.step();
    weather.animate();
    animal.position.copy(body.translation());
    const speed = body.linvel();
    body3d.move(speed.x, speed.z);
    renderer.render(scene, camera);
    options.drawn();
  });

  return {
    setScene: weather.set,
    setColor: (color) => { animal.material.color.set(color); },
    setLook: body3d.wear,
    dispose: () => {
      renderer.setAnimationLoop(null);
      renderer.dispose();
      world.free();
      disposeControls();
    },
  };
}
