// Optional paths with abilities; "normal" has none. Names and effects are our own, and are all data.
import rules from '../rules/abilities.json' with { type: 'json' };
import { HOUR, RuleError, clamp, dayOf, must, pick, type Need, type Pet } from './pet.ts';

export interface Ability { name: string; rank: number; energy: number; hours: number; coins?: number; needs?: Partial<Record<Need, number>> }
export interface Calling { path: string; chosenDay: number; uses: number; readyAt: Record<string, number> }
export const paths = rules.paths as Record<string, Ability[]>;

export const rank = (calling: Calling | undefined): number => Math.floor((calling?.uses ?? 0) / rules.usesPerRank);

/** Changing path starts over, and not too often. */
export function choosePath(pet: Pet, path: unknown, now: number): void {
  pick(paths, String(path), 'path');
  if (pet.calling && dayOf(now) - pet.calling.chosenDay < rules.changeEveryDays) throw new RuleError(`a path can change every ${rules.changeEveryDays} days`);
  pet.calling = { path: String(path), chosenDay: dayOf(now), uses: 0, readyAt: {} };
}

function ready(pet: Pet, name: unknown, now: number): Ability {
  const ability = paths[pet.calling?.path ?? 'normal']?.find((a) => a.name === name);
  if (!ability || ability.rank > rank(pet.calling)) throw new RuleError('they have not learned that');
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
  calling.readyAt[ability.name] = now + ability.hours * HOUR;
}
