// Runs a mind on a virtual clock, so a day of life can be measured in the time the model takes to answer.
import type { Harness } from './harness.ts';
import { createMind, type Clock } from './mind.ts';
import { sizeOf, type Memory } from './memory.ts';
import type { Answer } from './router.ts';
import { simulatedWorld } from './worlds.ts';

export interface SimulateOptions {
  hours: number;
  think?: (prompt: string) => Promise<Answer | null>;
  /** Your own harness, measured in place of the built-in one. */
  harness?: Harness;
  /** Seconds the answer took; measured for a real model, fixed for a pretend one. */
  latency(run: () => Promise<Answer | null>): Promise<[Answer | null, number]>;
  maxThoughtsPerHour?: number;
  memoryBytes?: number;
  start?: number;
}

export async function simulate(options: SimulateOptions) {
  let now = options.start ?? 0;
  const clock: Clock = { now: () => now, sleep: (ms) => { now += ms; return Promise.resolve(); } };
  const end = now + options.hours * 3_600_000;
  const seconds: number[] = [];
  const report = { hours: options.hours, actions: 0, thoughts: 0, byReason: {} as Record<string, number>, byAction: {} as Record<string, number>, inputTokens: 0, outputTokens: 0, usd: 0, meanAnswerSeconds: 0, memoryBytes: 0, memories: 0 };
  let saved: Memory[] = [];
  const count = (into: Record<string, number>, key: string) => { into[key] = (into[key] ?? 0) + 1; };

  // Whatever was asked takes its time off the virtual day.
  const timed = async (run: () => Promise<Answer | null>) => {
    const [answer, took] = await options.latency(run);
    now += took * 1000;
    seconds.push(took);
    return answer;
  };
  const { think, harness } = options;

  const mind = createMind({
    world: simulatedWorld(clock),
    clock,
    store: { load: () => saved, save: (entries) => { saved = entries; } },
    think: think && ((text) => timed(() => think(text))),
    harness: harness && { choose: (view, memories) => timed(() => harness.choose(view, memories)) },
    maxThoughtsPerHour: options.maxThoughtsPerHour,
    memoryBytes: options.memoryBytes,
  });

  await mind.live((step) => {
    if (step instanceof Error) throw step;
    report.actions++;
    count(report.byReason, step.why);
    count(report.byAction, step.doing);
    report.inputTokens += step.answer?.inputTokens ?? 0;
    report.outputTokens += step.answer?.outputTokens ?? 0;
    report.usd += step.answer?.usd ?? 0;
  }, () => now >= end);

  report.thoughts = seconds.length;
  report.meanAnswerSeconds = seconds.length ? seconds.reduce((a, b) => a + b, 0) / seconds.length : 0;
  report.memories = saved.length;
  report.memoryBytes = sizeOf(saved);
  return report;
}
