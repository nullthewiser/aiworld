// Getting somewhere: on foot for nothing, quicker for a fare, or at a run for some energy.
import rules from '../rules/travel.json' with { type: 'json' };
import { spend } from './life.ts';
import { RuleError, pick, type Pet } from './pet.ts';
import type { Conditions } from './surroundings.ts';

export const waysToTravel = rules.ways;

/** Pays for the journey and says how long it takes. Staying where you are costs nothing. */
export function journey(pet: Pet, way: string, onFoot: number, now: number, town: Conditions): number {
  const rule = pick(rules.ways, way, 'way to travel');
  if (town.forbidden.includes(way)) throw new RuleError('a town rule does not allow that just now');
  if (onFoot === 0) return 0;
  if (pet.needs.energy < rule.energy) throw new RuleError('too tired to run');
  spend(pet, town.free.includes(way) ? 0 : rule.fare * town.fare, now, 'the fare');
  pet.needs.energy -= rule.energy;
  return Math.round(onFoot * rule.time * town.time);
}
