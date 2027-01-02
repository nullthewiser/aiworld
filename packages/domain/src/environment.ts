// The world outside a character: the season, and how each place is doing this week.
import { createNoise2D } from 'simplex-noise';
import growth from '../rules/growth.json' with { type: 'json' };
import { stream } from './chance.ts';
import { DAY } from './pet.ts';

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export type Condition = 'low' | 'normal' | 'plenty';

const noise = createNoise2D(stream('places'));

export const season = (now: number): Season => growth.seasons[new Date(now).getUTCMonth()] as Season;

/** Places run low and recover by themselves, the same for everyone at the same time. */
export function condition(place: string, now: number): Condition {
  const rule = growth.conditions;
  const level = noise(now / DAY / rule.changesEveryDays, (stream(place)() * 100));
  if (level < rule.lowBelow) return 'low';
  return level > rule.plentyAbove ? 'plenty' : 'normal';
}
