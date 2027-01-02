// Where a character spends its own time: a favourite place, and places it has got the hang of.
import growth from '../rules/growth.json' with { type: 'json' };
import type { Pet } from './pet.ts';

export function spendTime(pet: Pet, place: string): void {
  pet.visits = { ...pet.visits, [place]: (pet.visits?.[place] ?? 0) + 1 };
}

const level = (visits: number, each = growth.familiar.visitsPerLevel) => Math.min(growth.familiar.most, Math.floor(visits / each));

function levels(visits: Record<string, number>, each?: number): Record<string, number> {
  const found: Record<string, number> = {};
  for (const [place, count] of Object.entries(visits)) found[place] = level(count, each);
  return found;
}

/** What familiarity adds to each gain made there. */
export const familiarity = (pet: Pet, place: string | undefined): number => level(pet.visits?.[String(place)] ?? 0);

export const familiarPlaces = (pet: Pet): Record<string, number> => levels(pet.visits ?? {});

/** Everyone's visits with those one character has just finished added; nothing when there were none. */
export function treadTown(town: Record<string, number>, before: Pet['visits'], after: Pet['visits']): Record<string, number> | undefined {
  const added = Object.entries(after ?? {}).filter(([place, count]) => count > (before?.[place] ?? 0));
  if (!added.length) return undefined;
  const next = { ...town };
  for (const [place, count] of added) next[place] = (next[place] ?? 0) + count - (before?.[place] ?? 0);
  return next;
}

/** How worn the ground is from everyone's visits together. */
export const townWear = (town: Record<string, number>): Record<string, number> => levels(town, growth.townWear.visitsPerLevel);

/** The place they keep going back to, once they have been often enough to have one. */
export function favourite(pet: Pet): string | undefined {
  const [top] = Object.entries(pet.visits ?? {}).sort((a, b) => b[1] - a[1]);
  return top && top[1] >= growth.favouriteAfter ? top[0] : undefined;
}
