// A moment in a character's life, described in words, for any picture, video or world generator.
import scenes from '../rules/scenes.json' with { type: 'json' };
import { condition, season } from './environment.ts';
import { form, manners } from './personality.ts';
import type { Pet } from './pet.ts';

const lookup = (table: Record<string, string>, key: string | undefined, otherwise: string) => table[key ?? ''] ?? otherwise;

// Names are left out on purpose: they are the player's own words, and nothing typed goes to a generator.
export function scene(pet: Pet, now: number): string {
  const place = lookup(scenes.places, pet.at, scenes.anywhere);
  const state = pet.at ? lookup(scenes.conditions, condition(pet.at, now), '') : '';
  const who = [...manners(pet), form(pet, now), pet.species].filter(Boolean).join(', ');
  const friends = (pet.companions ?? []).map((c) => (/^[aeiou]/.test(c.kind) ? 'an ' : 'a ') + c.kind).join(' and ');
  const doing = lookup(scenes.doing, pet.doing, scenes.doing.wait);
  const here = state ? `, ${state}` : '';
  const company = friends ? `, with ${friends}` : '';
  return `${season(now)} in ${place}${here}. A ${who} in ${pet.color} is ${doing}${company}. ${scenes.style}`;
}
