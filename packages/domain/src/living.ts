// A character's own life: where they are, what they do by themselves, and how their loop is paced.
import town from '../../../levels/town.json' with { type: 'json' };
import { withoutSecrets } from './ai.ts';
import { record } from './events.ts';
import { limitOn } from './life.ts';
import { conditions, encounter } from './surroundings.ts';
import { journey } from './travel.ts';
import { isDoing, mind, DOINGS } from './mind.ts';
import { HOUR, RuleError, advance, alive, earn, guardian, dayOf, must, type LoopDay, type Need, type Pace, type Pet } from './pet.ts';

const actions = mind.actions as Record<string, { at?: string; seconds: number; needs: Partial<Record<Need, number>> }>;
const spot = (name: string | undefined) => town.places.find((p) => p.name === name);

/** How long it takes to get from one place to another. Someone who is nowhere yet is simply there. */
export function travelSeconds(from: string | undefined, to: string | undefined): number {
  const a = spot(from), b = spot(to);
  return a && b ? Math.round(Math.hypot(a.x - b.x, a.z - b.z) * mind.travelSecondsPerUnit) : 0;
}

export interface Nearby { name: string; minutes: number; goodFor: string[] }

/** What they can tell about the town from where they are. */
export function around(at: string | undefined): Nearby[] {
  return town.places.filter((p) => p.name !== at).map((p) => ({
    name: p.name,
    minutes: Math.ceil(travelSeconds(at, p.name) / 60),
    goodFor: DOINGS.filter((d) => actions[d]?.at === p.name),
  })).filter((p) => p.goodFor.length > 0);
}

// It keeps them going; it never counts as care from a guardian, so it changes no upbringing, points or coins.
function setOut(pet: Pet, to: string, now: number): void {
  record(pet, 'went', now, to);
  const met = encounter(pet.id, now);
  if (met) record(pet, 'met', now, met);
}

/** How they go, and the town rules in force. */
export interface Outing { way?: string; voted?: readonly string[] }

export function liveOn(pet: Pet, userId: string, doing: string, now: number, { way = 'walk', voted = [] }: Outing = {}): void {
  advance(pet, now);
  alive(pet, now);
  guardian(pet, userId);
  if (!isDoing(doing)) throw new RuleError('unknown action');
  if (now < (pet.busyUntil ?? 0)) throw new RuleError('still busy');
  if (limitOn(pet, doing)) throw new RuleError(`${pet.name} cannot ${doing}`);
  const rule = must(actions[doing]);
  const travel = journey(pet, way, travelSeconds(pet.at, rule.at), now, conditions(now, voted));
  // Nothing is earned yet: needs change when the action ends, or in part when it is stopped.
  pet.activity = { workFrom: now + travel * 1000, from: pet.at };
  // Going somewhere new is worth writing down.
  if (rule.at && rule.at !== pet.at) setOut(pet, rule.at, now);
  pet.at = [rule.at, pet.at].find(Boolean);
  pet.doing = doing;
  pet.busyUntil = now + (travel + rule.seconds) * 1000;
}

// Stopped on the way, they turn back to where they set out from, so stopping is never a shortcut anywhere.
// Stopped after arriving, they stay, and keep the share of the effects that the time there earned.
export function stopDoing(pet: Pet, userId: string, now: number): void {
  advance(pet, now);
  alive(pet, now);
  guardian(pet, userId);
  const { activity } = pet;
  if (!activity) throw new RuleError('nothing to stop');
  earn(pet, activity, now);
  if (now < activity.workFrom) pet.at = activity.from;
  delete pet.doing;
  delete pet.busyUntil;
}

const within = (value: unknown, min: number, max: number, what: string): number => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) throw new RuleError(`${what} must be from ${min} to ${max}`);
  return value;
};

const recent = (pet: Pet, now: number) => (pet.heard ?? []).filter((h) => h.at > now - mind.limits.heardHours * HOUR);

/** A guardian's words stay with them for a while, so they can act on what they were told. */
export function hear(pet: Pet, userId: string, text: string, now: number): void {
  guardian(pet, userId);
  pet.heard = [...recent(pet, now), { at: now, by: userId, text }].slice(-mind.limits.heard);
}

// Each guardian only gets their own words back: what one says is not shown to another.
export const heardFrom = (pet: Pet, userId: string, now: number): string[] => recent(pet, now).filter((h) => h.by === userId).map((h) => h.text);

export const defaultPace = (): Pace => ({ thoughtsPerHour: mind.maxThoughtsPerHour, memoryBytes: mind.memoryBytes, notes: '' });

export function setPace(pet: Pet, userId: string, wanted: Partial<Record<keyof Pace, unknown>>): Pace {
  guardian(pet, userId);
  const { notes } = wanted;
  if (typeof notes !== 'string' || notes.length > mind.limits.notes) throw new RuleError(`notes can be up to ${mind.limits.notes} characters`);
  pet.pace = {
    thoughtsPerHour: within(wanted.thoughtsPerHour, 0, mind.maxThoughtsPerHour, 'thoughts an hour'),
    memoryBytes: within(wanted.memoryBytes, mind.limits.minMemoryBytes, mind.memoryBytes, 'memory'),
    notes: withoutSecrets(notes),
    ...(wanted.thoughtsPerDay === undefined ? {} : { thoughtsPerDay: within(wanted.thoughtsPerDay, 0, mind.maxThoughtsPerHour * 24, 'thoughts a day') }),
  };
  return pet.pace;
}

/** What the runner says one turn used. It is only shown back, so odd numbers count as nothing. */
export interface Used { inputTokens?: unknown; outputTokens?: unknown }

const count = (value: unknown): number =>
  typeof value === 'number' && value > 0 && value <= mind.limits.reportedTokens ? Math.round(value) : 0;

export const spentForToday = (pace: Pace | undefined, loop: LoopDay[] | undefined, now: number): boolean =>
  pace?.thoughtsPerDay !== undefined && (loop?.find((d) => d.day === dayOf(now))?.thoughts ?? 0) >= pace.thoughtsPerDay;

export function tally(pet: Pet, used: Used | undefined, now: number): void {
  const today = dayOf(now);
  const days = (pet.loop ?? []).filter((d) => d.day > today - mind.limits.loopDays);
  let entry: LoopDay | undefined = days.find((d) => d.day === today);
  if (!entry) { entry = { day: today, actions: 0, thoughts: 0, inputTokens: 0, outputTokens: 0 }; days.push(entry); }
  entry.actions += 1;
  entry.thoughts += used ? 1 : 0;
  entry.inputTokens += count(used?.inputTokens);
  entry.outputTokens += count(used?.outputTokens);
  pet.loop = days;
}
