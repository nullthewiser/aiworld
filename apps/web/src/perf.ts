// What drawing the town costs on this device. No names, places or anything a player typed.

/** One drawn picture. Times are in milliseconds. */
export interface Sample { interval: number; simulate: number; render: number; calls: number; triangles: number; geometries: number; textures: number }
export type Probe = (sample: Sample) => void;

export interface Spread { p50: number; p95: number; p99: number; max: number }
export interface Summary {
  frames: number;
  seconds: number;
  fps: number;
  /** Pictures that came more than a 30 fps frame apart. */
  slow: number;
  interval: Spread;
  simulate: Spread;
  render: Spread;
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

/** Ten minutes at 60 pictures a second; older ones make way. */
const KEPT = 36_000;
const SLOW = 1000 / 30 + 1;

function spread(values: number[]): Spread {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (part: number) => Math.round((sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * part))] ?? 0) * 100) / 100;
  return { p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) };
}

export function recorder(limit = KEPT) {
  const samples: Sample[] = [];
  const add: Probe = (sample) => {
    samples.push(sample);
    if (samples.length > limit) samples.shift();
  };
  const summary = (): Summary => {
    // The first picture has nothing to be measured from.
    const gaps = samples.map((s) => s.interval).filter((ms) => ms > 0);
    const total = gaps.reduce((sum, ms) => sum + ms, 0);
    const most = (key: 'calls' | 'triangles' | 'geometries' | 'textures') => samples.reduce((top, s) => Math.max(top, s[key]), 0);
    return {
      frames: samples.length,
      seconds: Math.round(total / 100) / 10,
      fps: total ? Math.round(gaps.length * 10_000 / total) / 10 : 0,
      slow: gaps.filter((ms) => ms > SLOW).length,
      interval: spread(gaps),
      simulate: spread(samples.map((s) => s.simulate)),
      render: spread(samples.map((s) => s.render)),
      calls: most('calls'), triangles: most('triangles'), geometries: most('geometries'), textures: most('textures'),
    };
  };
  return { add, summary, samples: (): readonly Sample[] => samples };
}

/** What a browser may tell us about the machine. Anything it will not say is left out. */
export interface Machine {
  navigator?: { userAgent?: string; hardwareConcurrency?: number; deviceMemory?: number };
  devicePixelRatio?: number;
  innerWidth?: number;
  innerHeight?: number;
  performance?: { memory?: { usedJSHeapSize: number } };
}

/** The graphics chip's name, where the browser gives it. */
export function chip(canvas: Pick<HTMLCanvasElement, 'getContext'>): string {
  const gl = canvas.getContext('webgl2');
  const names = gl?.getExtension('WEBGL_debug_renderer_info');
  return names ? String(gl?.getParameter(names.UNMASKED_RENDERER_WEBGL)) : 'unknown';
}

function processor({ userAgent = 'unknown', hardwareConcurrency = 0, deviceMemory = 0 }: NonNullable<Machine['navigator']> = {}) {
  return { agent: userAgent, cores: hardwareConcurrency, memoryGb: deviceMemory };
}

export function device(machine: Machine, gpu: string) {
  const { performance, devicePixelRatio = 1, innerWidth = 0, innerHeight = 0 } = machine;
  return {
    ...processor(machine.navigator),
    width: innerWidth,
    height: innerHeight,
    pixelRatio: devicePixelRatio,
    heapMb: Math.round((performance?.memory?.usedJSHeapSize ?? 0) / 1e6),
    gpu,
  };
}

export interface Plan {
  /** Record, and offer the numbers. */
  record: boolean;
  /** Made-up characters to fill the town with, for a benchmark. */
  bench: number;
  seconds: number;
}

/** From the address (`?perf`, `?bench=10&seconds=30`), a benchmark build, or the player's own switch. */
export function plan(search: string, built: string | undefined, chosen: boolean): Plan {
  const asked = new URLSearchParams(search);
  const count = (value: string | null | undefined, most: number) => Math.min(most, Math.max(0, Math.floor(Number(value) || 0)));
  const bench = count(asked.get('bench') ?? built, 200);
  return { record: chosen || asked.has('perf') || bench > 0, bench, seconds: count(asked.get('seconds'), 600) || 30 };
}

const SPECIES = ['person', 'robot', 'animal'];
/** A crowd that keeps walking: the `turn` moves everyone on to the next place. */
export function crowd(count: number, places: readonly string[], turn: number) {
  return Array.from({ length: count }, (_, i) => ({ id: `bench${i}`, species: String(SPECIES[i % SPECIES.length]), place: places[(i + turn) % places.length] }));
}
