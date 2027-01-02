// Optional paths with abilities; "normal" has none. Names and effects are our own, and are all data.
import rules from '../rules/abilities.json' with { type: 'json' };
import packs from '../rules/packs.json' with { type: 'json' };
import type { PackPath } from './pack.ts';
import { HOUR, RuleError, advance, apply, clamp, dayOf, must, pick, retired, type Need, type Pet } from './pet.ts';

export interface Ability {
  name: string; rank: number; energy: number; hours: number; coins?: number; needs?: Partial<Record<Need, number>>;
  /** The branch it grows from: an earlier ability used this many times. */
  after?: { name: string; times: number };
  /** What the rest of the household gets from it. */
  others?: Partial<Record<Need, number>>;
}
export interface Calling { path: string; chosenDay: number; uses: number; readyAt: Record<string, number>; /** How often each ability has been used on this path. */ used?: Record<string, number> }
const added = packs.installed.paths as unknown as PackPath[];
export const paths: Record<string, Ability[]> = { ...(rules.paths as Record<string, Ability[]>) };

/** What installed packs call their paths and abilities, as each brought its own wording. */
export const pathTitles: Record<string, string[]> = {};
export const abilityTitles: Record<string, string[]> = {};
for (const path of added) {
  paths[path.id] = path.abilities;
  pathTitles[path.id] = path.title;
  for (const ability of path.abilities) abilityTitles[ability.name] = ability.title;
}

export const rank = (calling: Calling | undefined): number => Math.floor((calling?.uses ?? 0) / rules.usesPerRank);

/** Changing path starts over, and not too often. */
export function choosePath(pet: Pet, path: unknown, now: number): void {
  pick(paths, String(path), 'path');
  if (pet.calling && dayOf(now) - pet.calling.chosenDay < rules.changeEveryDays) throw new RuleError(`a path can change every ${rules.changeEveryDays} days`);
  pet.calling = { path: String(path), chosenDay: dayOf(now), uses: 0, readyAt: {} };
}

/** The abilities their path has opened to them so far. */
export const learned = (calling: Calling | undefined): Ability[] => (paths[calling?.path ?? 'normal'] ?? [])
  .filter((a) => a.rank <= rank(calling) && (!a.after || (calling?.used?.[a.after.name] ?? 0) >= a.after.times));

function ready(pet: Pet, name: unknown, now: number): Ability {
  const ability = learned(pet.calling).find((a) => a.name === name);
  if (!ability) throw new RuleError('they have not learned that');
  if (now < (pet.calling?.readyAt[ability.name] ?? 0)) throw new RuleError('that is not ready yet');
  if (pet.needs.energy < ability.energy) throw new RuleError('too tired');
  return ability;
}

/** One go at a first-rank ability of any path, without taking the path or keeping what it earns. */
export function tryAbility(pet: Pet, name: unknown): void {
  const ability = ([] as Ability[]).concat(...Object.values(paths)).find((a) => a.name === name && a.rank === 0);
  if (!ability) throw new RuleError('that cannot be tried');
  if (pet.needs.energy < ability.energy) throw new RuleError('too tired');
  pet.needs.energy -= ability.energy;
  for (const [need, by] of Object.entries(ability.needs ?? {})) pet.needs[need as Need] = clamp(pet.needs[need as Need] + by);
}

export function useAbility(pet: Pet, name: unknown, now: number): void {
  const ability = ready(pet, name, now);
  const calling = must(pet.calling);
  pet.needs.energy -= ability.energy;
  for (const [need, by] of Object.entries(ability.needs ?? {})) pet.needs[need as Need] = clamp(pet.needs[need as Need] + by);
  pet.purse += ability.coins ?? 0;
  calling.uses += 1;
  calling.used = { ...calling.used, [ability.name]: (calling.used?.[ability.name] ?? 0) + 1 };
  calling.readyAt[ability.name] = now + ability.hours * HOUR;
}

/** Lets an ability just used reach the rest of the household. Returns those it changed. */
export function reach(pet: Pet, name: unknown, household: Pet[], now: number): Pet[] {
  const others = learned(pet.calling).find((a) => a.name === name)?.others;
  if (!others) return [];
  return household.filter((other) => other.id !== pet.id && !retired(other, now)).map((other) => {
    advance(other, now);
    apply(other, { needs: others });
    return other;
  });
}
