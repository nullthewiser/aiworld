// Where a character spends its own time: a favourite place, and places it has got the hang of.
import growth from '../rules/growth.json' with { type: 'json' };
import type { Pet } from './pet.ts';

export function spendTime(pet: Pet, place: string): void {
  pet.visits = { ...pet.visits, [place]: (pet.visits?.[place] ?? 0) + 1 };
}

const level = (visits: number) => Math.min(growth.familiar.most, Math.floor(visits / growth.familiar.visitsPerLevel));

/** What familiarity adds to each gain made there. */
export const familiarity = (pet: Pet, place: string | undefined): number => level(pet.visits?.[String(place)] ?? 0);

export function familiarPlaces(pet: Pet): Record<string, number> {
  const levels: Record<string, number> = {};
  for (const [place, visits] of Object.entries(pet.visits ?? {})) levels[place] = level(visits);
  return levels;
}

/** The place they keep going back to, once they have been often enough to have one. */
export function favourite(pet: Pet): string | undefined {
  const [top] = Object.entries(pet.visits ?? {}).sort((a, b) => b[1] - a[1]);
  return top && top[1] >= growth.favouriteAfter ? top[0] : undefined;
}
