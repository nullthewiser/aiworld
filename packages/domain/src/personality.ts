// Turns a temperament into how a character comes across and what it would rather do. The numbers are in ../rules.
import rules from '../rules/personality.json' with { type: 'json' };
import growth from '../rules/growth.json' with { type: 'json' };
import { DOINGS, type Doing } from './mind.ts';
import { favourite } from './places.ts';
import { holds, stage, temperament, type Pet, type Trait } from './pet.ts';

const manner = rules.manner as Record<Trait, { high: string; low: string }>;
const drives = rules.drives as Record<Doing, Partial<Record<Trait, number>>>;

/** A few words for each trait that stands out. */
export function manners(pet: Pet): string[] {
  const mix = temperament(pet);
  const words = (Object.keys(manner) as Trait[])
    .filter((t) => mix[t] >= rules.high || mix[t] <= rules.low)
    .map((t) => (mix[t] >= rules.high ? manner[t].high : manner[t].low));
  return words.length ? words : [rules.even];
}

/** Everything it can do by itself, what it leans towards first. */
export function leanings(pet: Pet): Doing[] {
  const mix = temperament(pet);
  const pull = (d: Doing) => Object.entries(drives[d]).reduce((sum, [t, weight]) => sum + (mix[t as Trait] - 50) * weight, 0);
  return [...DOINGS].sort((a, b) => pull(b) - pull(a));
}

/** What a grown character has become, from how it was raised. */
export function form(pet: Pet, now: number): string | undefined {
  if (!growth.formsFrom.includes(stage(pet, now))) return undefined;
  const mix = temperament(pet);
  return growth.forms.find((f) => holds(f.when, { ...mix, favourite: favourite(pet) }))?.name;
}
