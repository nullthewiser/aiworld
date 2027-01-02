// The 3D town: three.js draws it, Rapier moves the animal. No screens here.
import * as THREE from 'three';
import { useEventListener, useGamepad } from '@vueuse/core';
import { effectScope } from 'vue';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Scene } from '@creature/domain';
import { cast, type Character } from './cast.ts';
import { navigator } from './nav.ts';
import { pace } from './pace.ts';
import { free } from './free.ts';
import type { Probe } from './perf.ts';

export interface Place { name: string; x: number; z: number; color: string; model?: string; size?: number }
/** A ready-made model that only decorates. `turn` is in degrees. */
export interface Prop { model: string; x: number; z: number; turn?: number; size?: number }
type LoadModel = (url: string) => Promise<THREE.Object3D>;
export interface Town {
  setScene: (scene: Scene) => void;
  /** How well each place is known, which wears the ground around it. */
  setUse: (levels: Record<string, number>) => void;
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
  /** Told what every picture cost, while performance is being recorded. */
  probe?: Probe;
}

const HEIGHT = 300;
/** Sharp on dense screens without drawing four or nine times the pixels. */
const SHARPEST = 2;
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

function texture(ground: Solid, { models, ground: name }: TownOptions, loaded: () => void) {
  if (!name || !models) return;
  new THREE.TextureLoader().load(models + name, (map) => {
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(10, 10);
    map.colorSpace = THREE.SRGBColorSpace;
    ground.material.map = map;
    ground.material.needsUpdate = true;
    loaded();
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
      const hit = ray.intersectObjects(markers, false)[0];
      if (hit) gizmo.attach(hit.object);
    });
  }
  return () => { orbit.dispose(); gizmo.dispose(); };
}

// A patch of trodden earth under each place, wider the better it is known.
function wear(scene: THREE.Scene, places: Place[]) {
  const patches = places.map(({ name, x, z }) => {
    const patch = solid(scene, new THREE.CircleGeometry(1, 24), '#9a7b52');
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(x, 0.02, z);
    patch.receiveShadow = true;
    patch.visible = false;
    return { name, patch };
  });
  return (levels: Record<string, number>) => {
    for (const { name, patch } of patches) {
      const level = levels[name] ?? 0;
      patch.visible = level > 0;
      patch.scale.setScalar(2 + level);
    }
  };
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

// The right stick of a controller turns the view around the town. True while it is turning.
function turnWithStick(camera: THREE.Camera, pads: readonly Pick<Gamepad, 'axes'>[]): boolean {
  const stick = pads[0]?.axes[2] ?? 0;
  // Sticks rarely rest exactly in the middle.
  if (Math.abs(stick) < 0.2) return false;
  camera.position.applyAxisAngle(camera.up, stick * 0.03);
  camera.lookAt(0, 0, 0);
  return true;
}

/** What draws the picture. The browser's graphics card by default; tests pass a stand-in. */
export type Renderer = Pick<THREE.WebGLRenderer, 'domElement' | 'setSize' | 'setPixelRatio' | 'setAnimationLoop' | 'render' | 'dispose'> & { info?: THREE.WebGLRenderer['info'] };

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

interface Drawing {
  renderer: Renderer;
  /** One step of the world; true when something in it is moving. */
  step: () => boolean;
  render: () => void;
  time: ReturnType<typeof pace>;
  probe?: Probe;
}

/** What the graphics card says it just did; nothing for a stand-in. */
function counted({ info }: Renderer) {
  if (!info) return { calls: 0, triangles: 0, geometries: 0, textures: 0 };
  return { calls: info.render.calls, triangles: info.render.triangles, geometries: info.memory.geometries, textures: info.memory.textures };
}

/** Runs the world at a steady rate and draws it when there is something to see. */
function run({ renderer, step, render, time, probe }: Drawing) {
  let before: number | undefined;
  renderer.setAnimationLoop((now) => {
    const due = time.steps(now);
    if (!due) return;
    const started = performance.now();
    let moving = false;
    for (let i = 0; i < due; i++) moving = step() || moving;
    const stepped = performance.now();
    // While recording, every picture is drawn, so that timings can be compared.
    if (!time.show(due, moving || !!probe)) return;
    render();
    const done = performance.now();
    probe?.({ interval: before === undefined ? 0 : now - before, simulate: stepped - started, render: done - stepped, ...counted(renderer) });
    before = now;
  });
}

function webgl(): Renderer {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true;
  return renderer;
}

export async function createTown(host: HTMLElement, options: TownOptions, draw: () => Renderer = webgl): Promise<Town> {
  await RAPIER.init();
  const { camera, renderer, fit, scene } = stage(host, draw());
  const time = pace();
  const light = new THREE.HemisphereLight(0xffffff, 0x445533, 2);
  scene.add(light);
  const ground = solid(scene, new THREE.BoxGeometry(30, 1, 30), '#79a35b');
  ground.position.y = -0.5;
  ground.receiveShadow = true;
  texture(ground, options, time.wake);
  void headset(renderer, options);
  sun(scene);
  const markers = options.places.map((p) => {
    const m = solid(scene, new THREE.ConeGeometry(2, 2, 6), p.color);
    m.position.set(p.x, 1, p.z);
    return m;
  });
  const trodden = wear(scene, options.places);
  const route = await navigator(await dress(scene, markers, options));
  const world = physicsWorld();
  const weather = weatherLayer(scene, ground, light);
  const characters = cast(scene, world, async (name) => {
    const made = await model(name, options);
    return made && shadowed(made);
  });
  const disposeControls = controls(scene, camera, renderer.domElement, markers, { ...options, changed: time.wake });
  const resized = () => { fit(); time.wake(); };
  const stopResizing = useEventListener(globalThis, 'resize', resized);
  // Controllers are watched until the town is taken down.
  const watching = effectScope();
  const pads = watching.run(() => useGamepad().gamepads);

  const step = () => {
    characters.walk(options.places, route);
    world.step();
    weather.animate();
    characters.draw();
    const turning = turnWithStick(camera, pads?.value ?? []);
    return turning || weather.falling() || characters.busy();
  };
  const render = () => {
    renderer.render(scene, camera);
    options.drawn();
  };
  run({ renderer, step, render, time, probe: options.probe });

  return {
    setScene: (next) => { weather.set(next); time.wake(); },
    setUse: (levels) => { trodden(levels); time.wake(); },
    setCast: async (list) => {
      await characters.set(list);
      time.wake();
    },
    dispose: () => {
      renderer.setAnimationLoop(null);
      stopResizing();
      watching.stop();
      disposeControls();
      free(scene);
      weather.dispose();
      renderer.dispose();
      world.free();
    },
  };
}
