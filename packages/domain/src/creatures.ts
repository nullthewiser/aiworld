// Wild creatures met around the town, and the companions a character brings home.
import growth from '../rules/growth.json' with { type: 'json' };
import { hash } from './chance.ts';
import { record } from './events.ts';
import { RuleError, advance, alive, dayOf, guardian, must, temperament, type Companion, type Pet } from './pet.ts';

const kinds = growth.creatures as Record<string, { skill: string; bonus: number }>;
const names = Object.keys(kinds);

/** Who is about where this character is today, if anyone new. */
export function wild(pet: Pet, now: number): string | undefined {
  if (!pet.at) return undefined;
  const found = must(names[hash(`${pet.at} ${dayOf(now)}`) % names.length]);
  return (pet.companions ?? []).some((c) => c.kind === found) ? undefined : found;
}

/** One try a day. A kind and trusting character is more likely to be followed home. */
export function befriend(pet: Pet, userId: string, now: number): { joined: boolean; kind: string } {
  advance(pet, now);
  alive(pet, now);
  guardian(pet, userId);
  const kind = wild(pet, now);
  if (!kind) throw new RuleError('no one new is about');
  const friends: Companion[] = pet.companions ?? [];
  if (friends.length >= growth.befriend.most) throw new RuleError(`at most ${growth.befriend.most} companions`);
  const day = dayOf(now);
  if (pet.triedDay === day) throw new RuleError('one try a day');
  pet.triedDay = day;
  const mix = temperament(pet), rule = growth.befriend;
  const chance = rule.baseChance + mix.kindness * rule.kindnessWeight + mix.trust * rule.trustWeight;
  const joined = hash(`${pet.id} ${kind} ${day}`) % 100 < chance;
  if (joined) {
    pet.companions = [...friends, { kind, since: now }];
    record(pet, 'befriended', now, kind);
  }
  return { joined, kind };
}
