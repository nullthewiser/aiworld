// The endless loop: look around, decide, act, and look again when the action is done.
// How fast it goes is the model's answer time plus the time the action takes.
import { BehaviourTree, State } from 'mistreevous';
import behaviour from '../../domain/rules/behaviour.json' with { type: 'json' };
import { around, spentForToday } from '../../domain/src/living.ts';
import { DOINGS, mind, type Doing } from '../../domain/src/mind.ts';
import type { LoopDay, Pace } from '../../domain/src/pet.ts';
import type { Used } from '../../domain/src/living.ts';
import { pickWord } from './decide.ts';
import type { Harness } from './harness.ts';
import { recall, remember, type Memory } from './memory.ts';
import type { Answer } from './router.ts';

/** What else they can notice; each is left out when there is nothing to tell. */
interface Senses { weather?: string; heard?: string[]; nearby?: { name: string; at?: string }[] }
export interface Observation extends Senses { name: string; species: string; stage: string; manners?: string[]; leaning?: string; needs: { food: number; energy: number; joy: number }; busyUntil: number; retired: boolean; at?: string; pace?: Pace; loop?: LoopDay[]; familiar?: Record<string, number>; routine?: Doing; told?: string[] }
export interface World {
  observe(): Promise<Observation>;
  /** Starts the action and says when it ends. used: what thinking about it took, when a model was asked. */
  act(doing: Doing, used?: Used & { provider?: string }): Promise<{ busyUntil: number }>;
}
export interface Clock { now(): number; sleep(ms: number): Promise<void> }
export interface Store {
  load(): Memory[];
  save(entries: Memory[]): void;
  /** Keeps what no longer fits the allowance. Without it, that is forgotten for good. */
  archive?: (gone: Memory[]) => void;
}

/** why: 'model' chose, 'urgent' need, 'ration' of thoughts used up, or the model gave 'no answer'. */
export interface Step { doing: Doing; why: 'model' | 'routine' | 'urgent' | 'ration' | 'no answer'; answer?: Answer; until: number }

export interface MindOptions {
  world: World;
  clock: Clock;
  store: Store;
  /** The built-in harness asks this. */
  think?: (prompt: string) => Promise<Answer | null>;
  /** Your own harness, used instead of the built-in one. */
  harness?: Harness;
  maxThoughtsPerHour?: number;
  memoryBytes?: number;
  notes?: string;
}

type NeedName = keyof Observation['needs'];
const NEEDS: NeedName[] = ['food', 'energy', 'joy'];

// What they do without thinking, as a behaviour tree in the rules: look after the lowest need, otherwise what they lean towards.
export function habit(needs: Observation['needs'], leaning?: string): Doing {
  const lowest = NEEDS.reduce<NeedName>((a, b) => (needs[b] < needs[a] ? b : a), 'food');
  let chosen: Doing = 'wait';
  const agent = {
    Lowest: (need: NeedName) => need === lowest && needs[need] < mind.selfCap,
    Do: (doing: Doing) => { chosen = doing; return State.SUCCEEDED; },
    Lean: () => { chosen = DOINGS.find((d) => d === leaning) ?? 'wait'; return State.SUCCEEDED; },
  };
  new BehaviourTree(behaviour.tree, agent).step();
  return chosen;
}

function senses({ weather, heard = [], nearby = [] }: Senses): string {
  const others = nearby.map((n) => (n.at ? `${n.name} is at the ${n.at}` : n.name)).join(', ');
  const said = heard.map((text) => JSON.stringify(text)).join(' ');
  return (weather ? `The weather is ${weather}. ` : '') + (others ? `Others you know: ${others}. ` : '') +
    (said ? `Your guardian said to you lately: ${said} ` : '');
}

// What their guardian asks of them and has taught them.
function guidance({ told = [], pace }: Observation, notes: string): string {
  const taught = [pace?.notes, notes].join('\n').trim().slice(0, mind.limits.notes);
  return (told.length ? `${told.join(' ')} ` : '') + (taught ? `Your guardian taught you: ${taught} ` : '');
}

// Places they have been to often enough to know.
function knows({ familiar = {} }: Observation): string {
  const places = Object.keys(familiar).filter((place) => (familiar[place] ?? 0) > 0);
  return places.length ? `You know these places well and do better there: ${places.join(', ')}. ` : '';
}

// What is on their mind now, to pick the memories that matter.
const about = (seen: Observation): string => [seen.at, ...(seen.heard ?? []), ...(seen.nearby ?? []).map((n) => n.name)].join(' ');

/** notes: context and skills the guardian gives their own character. */
export function prompt(seen: Observation, memories: readonly Memory[], notes = ''): string {
  // Small models copy what they remember doing, and did one thing all day. Asking for a change breaks that.
  const recalled = recall(memories, about(seen)).map((m) => m.text).join(' ');
  const recent = recalled ? `${recalled} Do something different from what you just did.` : 'Nothing yet.';
  const town = around(seen.at).map((p) => `${p.name} (${p.minutes} min, to ${p.goodFor.join(' or ')})`).join(', ');
  const where = seen.at ? `You are at the ${seen.at}. ` : '';
  const manners = seen.manners ? ` You come across as ${seen.manners.join(', ')}.` : '';
  return guidance(seen, notes) + knows(seen) + `You are ${seen.name}, a ${seen.stage} ${seen.species}.${manners} Needs from 0 to 100: ${JSON.stringify(seen.needs)}. ` +
    `${where}Places: ${town}. Getting there takes that long. ${senses(seen)}You remember: ${recent} Reply with exactly one word, what you do next: ${DOINGS.join(', ')}.`;
}

// Asks a model for one word. Without a model there is nothing to ask, and habit takes the turn.
const builtIn = ({ think, notes }: MindOptions): Harness => ({
  choose: async ({ see }, memories) => (think ? think(prompt(see, memories, notes)) : null),
});

export function createMind(options: MindOptions) {
  const { world, clock, store } = options;
  const harness = options.harness ?? builtIn(options);
  let thoughts: number[] = [];
  let memories = store.load();

  // The runner's own settings win; otherwise what the guardians chose in the app.
  const perHour = (seen: Observation) => options.maxThoughtsPerHour ?? seen.pace?.thoughtsPerHour ?? mind.maxThoughtsPerHour;
  const limit = (seen: Observation) => ({ bytes: options.memoryBytes ?? seen.pace?.memoryBytes ?? mind.memoryBytes, halfLifeHours: mind.memoryHalfLifeHours });

  async function decide(seen: Observation): Promise<Omit<Step, 'until'>> {
    // What the guardian set down in advance comes first, and costs nothing.
    if (seen.routine) return { doing: seen.routine, why: 'routine' };
    const habitual = habit(seen.needs, seen.leaning);
    // A pressing need is handled by habit, which costs nothing.
    if (Math.min(...Object.values(seen.needs)) < mind.urgentBelow) return { doing: habitual, why: 'urgent' };
    thoughts = thoughts.filter((at) => at > clock.now() - 3_600_000);
    if (thoughts.length >= perHour(seen) || spentForToday(seen.pace, seen.loop, clock.now())) return { doing: habitual, why: 'ration' };
    const thoughtsLeft = perHour(seen) - thoughts.length;
    thoughts.push(clock.now());
    // Looking back takes work, and the built-in harness does its own: it is done only if a harness reads it.
    const view = { see: seen, may: DOINGS, get remember() { return recall(memories, about(seen)).map((m) => m.text); }, spend: { thoughtsLeft } };
    const answer = await harness.choose(view, memories);
    const chosen = answer ? pickWord(answer.text, DOINGS) : undefined;
    if (!answer || !chosen) return { doing: habitual, why: 'no answer', ...(answer ? { answer } : {}) };
    return { doing: chosen, why: 'model', answer };
  }

  // Adds what they just did, and hands over whatever that pushed out.
  function keep(doing: Doing, seen: Observation): void {
    const before = store.load();
    const entry = { at: clock.now(), text: `I chose to ${doing}.`, importance: mind.actions[doing].importance };
    memories = remember(before, entry, limit(seen));
    const gone = [...before, entry].filter((m) => !memories.includes(m));
    // Put away first: a failure leaves the memory where it was.
    if (gone.length) store.archive?.(gone);
    store.save(memories);
  }

  // One turn. Returns nothing when there was only waiting to do.
  async function step(): Promise<Step | 'retired' | undefined> {
    const seen = await world.observe();
    if (seen.retired) return 'retired';
    if (seen.busyUntil > clock.now()) {
      await clock.sleep(seen.busyUntil - clock.now());
      return undefined;
    }
    // Their person may have kept or forgotten something since the last turn.
    memories = store.load();
    const choice = await decide(seen);
    const { busyUntil } = await world.act(choice.doing, choice.answer);
    keep(choice.doing, seen);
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
