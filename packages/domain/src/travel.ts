// Getting somewhere: on foot for nothing, quicker for a fare, or at a run for some energy.
import rules from '../rules/travel.json' with { type: 'json' };
import { RuleError, pick, type Pet } from './pet.ts';

export const waysToTravel = rules.ways;

/** Pays for the journey and says how long it takes. Staying where you are costs nothing. */
export function journey(pet: Pet, way: string, onFoot: number): number {
  const rule = pick(rules.ways, way, 'way to travel');
  if (onFoot === 0) return 0;
  if (pet.purse < rule.fare) throw new RuleError('the purse cannot cover the fare');
  if (pet.needs.energy < rule.energy) throw new RuleError('too tired to run');
  pet.purse -= rule.fare;
  pet.needs.energy -= rule.energy;
  return Math.round(onFoot * rule.time);
}
