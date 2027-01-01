// The endless loop: look around, decide, act, and look again when the action is done.
// How fast it goes is the model's answer time plus the time the action takes.
import { DOINGS, mind, type Doing } from '../../domain/src/mind.ts';
import { pickWord } from './decide.ts';
import { remember, type Memory } from './memory.ts';
import type { Answer } from './router.ts';

export interface Observation { name: string; species: string; stage: string; needs: { food: number; energy: number; joy: number }; busyUntil: number; retired: boolean }
export interface World {
  observe(): Promise<Observation>;
  /** Starts the action and says when it ends. */
  act(doing: Doing): Promise<{ busyUntil: number }>;
}
export interface Clock { now(): number; sleep(ms: number): Promise<void> }
export interface Store { load(): Memory[]; save(entries: Memory[]): void }

/** why: 'model' chose, 'urgent' need, 'ration' of thoughts used up, or the model gave 'no answer'. */
export interface Step { doing: Doing; why: 'model' | 'urgent' | 'ration' | 'no answer'; answer?: Answer; until: number }

export interface MindOptions {
  world: World;
  clock: Clock;
  store: Store;
  think(prompt: string): Promise<Answer | null>;
  maxThoughtsPerHour?: number;
  memoryBytes?: number;
  notes?: string;
}

const NOTES_LIMIT = 4000;
const restores = { food: 'eat', energy: 'rest', joy: 'play' } as const satisfies Record<string, Doing>;

// What they do without thinking: look after the lowest need.
export function habit(needs: Observation['needs']): Doing {
  const lowest = (Object.keys(restores) as (keyof typeof restores)[]).reduce((a, b) => (needs[b] < needs[a] ? b : a));
  return needs[lowest] < mind.selfCap ? restores[lowest] : 'wait';
}

/** notes: context and skills the guardian gives their own character. */
export function prompt(seen: Observation, memories: readonly Memory[], notes = ''): string {
  const recent = memories.slice(-5).map((m) => m.text).join(' ') || 'Nothing yet.';
  const taught = notes.trim().slice(0, NOTES_LIMIT);
  return (taught ? `Your guardian taught you: ${taught} ` : '') + `You are ${seen.name}, a ${seen.stage} ${seen.species}. Needs from 0 to 100: ${JSON.stringify(seen.needs)}. ` +
    `You remember: ${recent} Reply with exactly one word, what you do next: ${DOINGS.join(', ')}.`;
}

export function createMind(options: MindOptions) {
  const { world, clock, store } = options;
  const perHour = options.maxThoughtsPerHour ?? mind.maxThoughtsPerHour;
  const limit = { bytes: options.memoryBytes ?? mind.memoryBytes, halfLifeHours: mind.memoryHalfLifeHours };
  let thoughts: number[] = [];
  let memories = store.load();

  async function decide(seen: Observation): Promise<Omit<Step, 'until'>> {
    const habitual = habit(seen.needs);
    // A pressing need is handled by habit, which costs nothing.
    if (Math.min(...Object.values(seen.needs)) < mind.urgentBelow) return { doing: habitual, why: 'urgent' };
    thoughts = thoughts.filter((at) => at > clock.now() - 3_600_000);
    if (thoughts.length >= perHour) return { doing: habitual, why: 'ration' };
    thoughts.push(clock.now());
    const answer = await options.think(prompt(seen, memories, options.notes));
    const chosen = answer ? pickWord(answer.text, DOINGS) : undefined;
    if (!answer || !chosen) return { doing: habitual, why: 'no answer', ...(answer ? { answer } : {}) };
    return { doing: chosen, why: 'model', answer };
  }

  // One turn. Returns nothing when there was only waiting to do.
  async function step(): Promise<Step | 'retired' | undefined> {
    const seen = await world.observe();
    if (seen.retired) return 'retired';
    if (seen.busyUntil > clock.now()) {
      await clock.sleep(seen.busyUntil - clock.now());
      return undefined;
    }
    const choice = await decide(seen);
    const { busyUntil } = await world.act(choice.doing);
    memories = remember(memories, { at: clock.now(), text: `I chose to ${choice.doing}.`, importance: mind.actions[choice.doing].importance }, limit);
    store.save(memories);
    // Never spin, even if the world says the action is already over.
    await clock.sleep(Math.max(1000, busyUntil - clock.now()));
    return { ...choice, until: busyUntil };
  }

  // Runs until the character retires or the caller stops it. Failures back off and try again.
  async function live(watch: (step: Step | Error) => void, stop: () => boolean): Promise<void> {
    let delay = mind.retrySeconds.first;
    while (!stop()) {
      try {
        const done = await step();
        if (done === 'retired') return;
        if (done) watch(done);
        delay = mind.retrySeconds.first;
      } catch (error) {
        watch(error as Error);
        await clock.sleep(delay * 1000);
        delay = Math.min(delay * 2, mind.retrySeconds.most);
      }
    }
  }

  return { step, live, memories: () => memories };
}
