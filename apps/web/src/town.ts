// The 3D town: three.js draws it, Rapier moves the animal. No Vue here.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Scene } from '@creature/domain';
import { cast, type Character } from './cast.ts';
import { navigator } from './nav.ts';

export interface Place { name: string; x: number; z: number; color: string; model?: string; size?: number }
/** A ready-made model that only decorates. `turn` is in degrees. */
export interface Prop { model: string; x: number; z: number; turn?: number; size?: number }
export type LoadModel = (url: string) => Promise<THREE.Object3D>;
export interface Town {
  setScene: (scene: Scene) => void;
  /** Who is in the town, where each is going and what each looks like. */
  setCast: (characters: Character[]) => Promise<void>;
  dispose: () => void;
}
export interface TownOptions {
  places: Place[];
  scenery?: Prop[];
  /** Folder the model files are served from, ending in a slash. Without it no models are loaded. */
  models?: string;
  /** A pack texture to lay on the ground; the weather tints it. */
  ground?: string;
  load?: LoadModel;
  editing: boolean;
  /** Told how to enter VR, on devices that can. */
  vr?: (enter: () => Promise<void>) => void;
  drawn: () => void;
}

const HEIGHT = 300;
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

function texture(ground: Solid, { models, ground: name }: TownOptions) {
  if (!name || !models) return;
  new THREE.TextureLoader().load(models + name, (map) => {
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(10, 10);
    map.colorSpace = THREE.SRGBColorSpace;
    ground.material.map = map;
    ground.material.needsUpdate = true;
  });
}

// three.js does the VR; we only say how to enter it where a headset can be used.
async function headset(renderer: Renderer, { vr }: TownOptions) {
  const { xr } = renderer as Partial<THREE.WebGLRenderer>;
  const device = (globalThis.navigator as Partial<Navigator>).xr;
  if (!vr || !xr || !device || !(await device.isSessionSupported('immersive-vr'))) return;
  xr.enabled = true;
  vr(async () => { await xr.setSession(await device.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] })); });
}

/** Puts the models in, and says what is in the way. */
async function dress(scene: THREE.Scene, markers: Solid[], options: TownOptions): Promise<THREE.Box3[]> {
  const blocks: THREE.Box3[] = [];
  // Each file is read once; every use of it is a copy.
  const read = new Map<string | undefined, Promise<THREE.Object3D | undefined>>();
  const copy = async (name: string | undefined) => {
    const first = read.get(name) ?? model(name, options);
    read.set(name, first);
    const made = (await first)?.clone();
    return made && shadowed(made);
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
    // Roads are for walking on; anything else that stands up is walked around.
    const box = new THREE.Box3().setFromObject(made);
    if (box.max.y > 0.5) blocks.push(box);
  }));
  return blocks;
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
  return world;
}

// A low sun, so buildings and characters stand on the ground instead of floating over it.
function sun(scene: THREE.Scene) {
  const light = new THREE.DirectionalLight(0xffffff, 1.5);
  light.position.set(10, 20, 8);
  light.castShadow = true;
  Object.assign(light.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20 });
  light.shadow.mapSize.set(2048, 2048);
  scene.add(light);
}

function shadowed(made: THREE.Object3D) {
  made.traverse((part) => { part.castShadow = true; part.receiveShadow = true; });
  return made;
}

// The right stick of a controller turns the view around the town.
function turnWithStick(camera: THREE.Camera) {
  const pads = (globalThis.navigator as Partial<Navigator>).getGamepads?.() ?? [];
  const stick = pads.find((pad) => pad)?.axes[2] ?? 0;
  // Sticks rarely rest exactly in the middle.
  if (Math.abs(stick) < 0.2) return;
  camera.position.applyAxisAngle(camera.up, stick * 0.03);
  camera.lookAt(0, 0, 0);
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

function webgl(): Renderer {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true;
  return renderer;
}

export async function createTown(host: HTMLElement, options: TownOptions, draw: () => Renderer = webgl): Promise<Town> {
  await RAPIER.init();
  const { camera, renderer, scene } = stage(host, draw());
  const light = new THREE.HemisphereLight(0xffffff, 0x445533, 2);
  scene.add(light);
  const ground = solid(scene, new THREE.BoxGeometry(30, 1, 30), '#79a35b');
  ground.position.y = -0.5;
  ground.receiveShadow = true;
  texture(ground, options);
  void headset(renderer, options);
  sun(scene);
  const markers = options.places.map((p) => {
    const m = solid(scene, new THREE.ConeGeometry(2, 2, 6), p.color);
    m.position.set(p.x, 1, p.z);
    return m;
  });
  const route = await navigator(await dress(scene, markers, options));
  const world = physicsWorld();
  const weather = weatherLayer(scene, ground, light);
  const characters = cast(scene, world, async (name) => {
    const made = await model(name, options);
    return made && shadowed(made);
  });
  const disposeControls = controls(scene, camera, renderer.domElement, markers, options);

  renderer.setAnimationLoop(() => {
    characters.walk(options.places, route);
    world.step();
    weather.animate();
    characters.draw();
    turnWithStick(camera);
    renderer.render(scene, camera);
    options.drawn();
  });

  return {
    setScene: weather.set,
    setCast: characters.set,
    dispose: () => {
      renderer.setAnimationLoop(null);
      renderer.dispose();
      world.free();
      disposeControls();
    },
  };
}
