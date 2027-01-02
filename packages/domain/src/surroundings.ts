// What the town around a character does to a journey: rules the players voted in, and world events.
import rules from '../rules/surroundings.json' with { type: 'json' };
import { roll } from './chance.ts';
import type { Entry } from './commons.ts';
import { DAY, must } from './pet.ts';

interface Local { topic?: string; forbid?: string; free?: string }
const local = rules.local as Record<string, Local>;

/** The rules in force: the newest accepted proposal on each subject wins, so a later vote can undo an earlier one. */
export function inForce(votes: readonly Entry[]): string[] {
  const latest: Record<string, string> = {};
  for (const vote of votes) {
    const name = String(vote.fields.rule);
    const topic = local[name]?.topic;
    if (vote.status === 'accepted' && topic) latest[topic] = name;
  }
  return Object.values(latest);
}

export type WorldEvent = keyof typeof rules.events.kinds;

/** The same for everyone at the same time, and nobody can bring it on or put it off. */
export function worldEvent(now: number): WorldEvent | undefined {
  const { everyDays, chance, kinds } = rules.events;
  const next = roll(`event${Math.floor(now / DAY / everyDays)}`);
  if (next() >= chance) return undefined;
  const names = Object.keys(kinds) as WorldEvent[];
  return names[Math.floor(next() * names.length)];
}

const named = (values: (string | undefined)[]): string[] => values.filter((v): v is string => v !== undefined);

export interface Conditions { forbidden: string[]; free: string[]; time: number; fare: number }

export function conditions(now: number, voted: readonly string[] = []): Conditions {
  const chosen = voted.map((name) => must(local[name]));
  const event = worldEvent(now);
  const { time, fare } = event ? rules.events.kinds[event] : { time: 1, fare: 1 };
  return { forbidden: named(chosen.map((r) => r.forbid)), free: named(chosen.map((r) => r.free)), time, fare };
}

/** Who they come across on the way, if anyone. */
export function encounter(petId: string, now: number): string | undefined {
  const { chance, who } = rules.encounters;
  const next = roll(`meet${petId}${now}`);
  return next() < chance ? who[Math.floor(next() * who.length)] : undefined;
}
