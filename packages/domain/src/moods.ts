// How a character looks to be feeling, and what is being celebrated. Invented festivals, no real tragedies.
import moments from '../rules/moments.json' with { type: 'json' };
import rules from '../rules/seasons.json' with { type: 'json' };
import type { Pet } from './pet.ts';

/** How each mood looks and sounds, wherever a face or a moment is shown. */
export { moments };
export type Mood = 'happy' | 'content' | 'hungry' | 'tired' | 'sad';

export function mood(pet: Pet): Mood {
  if (pet.needs.food < 30) return 'hungry';
  if (pet.needs.energy < 30) return 'tired';
  if (pet.needs.joy < 30) return 'sad';
  return pet.needs.joy > 70 ? 'happy' : 'content';
}

export function festival(now: number): string | undefined {
  const day = new Date(now);
  return rules.festivals.find((f) => f.month === day.getUTCMonth() + 1 && day.getUTCDate() >= f.from && day.getUTCDate() <= f.to)?.name;
}
