// One recording of the town: what was measured, where it goes, and the benchmark crowd.
import { crowd, device, recorder, type Machine, type Plan, type Probe } from './perf.ts';

export interface Sink { add: Probe; stop: () => Promise<unknown> }
export interface Session {
  plan: Plan;
  machine: Machine;
  gpu: string;
  places: readonly string[];
  /** Where samples are also sent, when the player or a tester asked. */
  sink?: Sink;
  now: () => number;
  log: (line: string) => void;
}

export function session({ plan, machine, gpu, places, sink, now, log }: Session) {
  const kept = recorder();
  const began = now();
  let readyMs: number | undefined;
  const probe: Probe = (sample) => {
    readyMs ??= Math.round(now() - began);
    kept.add(sample);
    sink?.add(sample);
  };
  const head = () => ({ schema: 'aiworld.perf/1', takenAt: new Date(now()).toISOString(), bench: plan.bench, readyMs: readyMs ?? 0, device: device(machine, gpu), summary: kept.summary() });
  /** Everything, for a file. */
  const report = () => ({ ...head(), samples: kept.samples() });
  /** Ends a benchmark. One short line, so device farm and phone logs keep all of it. */
  const finish = () => {
    const result = head();
    log('AIWORLD_PERF ' + JSON.stringify(result));
    return result;
  };
  return { probe, report, finish, characters: (turn: number) => crowd(plan.bench, places, turn) };
}
