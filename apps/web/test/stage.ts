// A stand-in screen for the town: it draws nothing and remembers what it was asked to draw.
import type * as THREE from 'three';
import type { Renderer } from '../src/town.ts';

/** Draws nothing; remembers the scene and camera, and runs a frame when asked. */
export function stand() {
  const canvas = document.createElement('canvas');
  canvas.setPointerCapture = () => undefined;
  canvas.releasePointerCapture = () => undefined;
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 300 }) as DOMRect;
  let loop: ((time: number) => void) | null = null;
  let now = 1000;
  const seen: { scene?: THREE.Scene; camera?: THREE.Camera; disposed: boolean; drawn: number; ratio?: number; size?: [number, number] } = { disposed: false, drawn: 0 };
  const renderer = {
    domElement: canvas,
    setSize: (width: number, height: number) => { seen.size = [width, height]; },
    setPixelRatio: (ratio: number) => { seen.ratio = ratio; },
    setAnimationLoop: (f: ((time: number) => void) | null) => { loop = f; },
    render: (scene: THREE.Scene, camera: THREE.Camera) => { seen.drawn++; seen.scene = scene; seen.camera = camera; camera.updateMatrixWorld(); scene.updateMatrixWorld(); },
    dispose: () => { seen.disposed = true; },
  } as unknown as Renderer;
  /** Runs `n` screen refreshes, `ms` apart. */
  const frames = (n: number, ms = 1000 / 60) => { for (let i = 0; i < n; i++) { now += ms; loop?.(now); } };
  return { renderer, canvas, seen, frames, running: () => !!loop };
}
export const host = () => { const el = document.createElement('div'); Object.defineProperty(el, 'clientWidth', { value: 400, configurable: true }); return el; };
