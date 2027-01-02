// Pure rules engine: no network, database or clock. Every number and policy lives in ../rules/*.json.
import { skillBonus } from './learning.ts';
import { countJob, spend } from './life.ts';
import { RuleError, must, dayOf, range, SPECIES, actions, items, jobs, settingLevels, holds, pick, ageDays, stage, advance, alive, guardian, apply, HOUR, game } from './pet.ts';
import { chosenBody } from './pack.ts';
import type { Trait, Guardian, Settings, Design, Pet } from './pet.ts';
export * from './access.ts';
export * from './ai.ts';
export * from './input.ts';
export * from './breeding.ts';
export * from './chance.ts';
export * from './creatures.ts';
export * from './environment.ts';
export * from './guard.ts';
export * from './learning.ts';
export * from './outings.ts';
export * from './events.ts';
export * from './scene.ts';
export * from './integrations.ts';
export * from './townfile.ts';
export * from './offline.ts';
export * from './personality.ts';
export * from './places.ts';
export * from './asks.ts';
export * from './connectors.ts';
export * from './travel.ts';
export * from './surroundings.ts';
export * from './life.ts';
export * from './abilities.ts';
export * from './screen.ts';
export * from './moods.ts';
export * from './quiz.ts';
export * from './commons.ts';
export * from './pack.ts';
export * from './picture.ts';
export * from './tiled.ts';
export * from './living.ts';
export { marketView } from './marketview.ts';
export type * from './marketview.ts';
export { bundle, marketRules, priceOf, leaveMarket, theirListings, post as postListing, move as moveListing, review as reviewListing, waitingOn } from './market.ts';
export type * from './market.ts';
export * from './profile.ts';
export { guardian as guardianOf } from './pet.ts';
export * from './mind.ts';
export * from './social.ts';
export * from './world.ts';
export type * from './protocol.ts';
export { DAY, HOUR, dayOf, RuleError, SPECIES, advance, ageDays, game, items, lifespanDays, must, policies, retired, stage, temperament } from './pet.ts';
export type { Happening, Companion, Past, ActionName, LoopDay, Pace, Arrangement, CareDay, Design, Guardian, Invite, Need, Pet, Settings, Trait, Visits } from './pet.ts';

// Nature: fixed at birth, derived from the id so it cannot be rerolled by a client.
function gene(id: string, salt: string): number {
  let h = 2166136261;
  const s = id + salt;
  for (let i = 0; i < s.length; i++) h = ((h ^ s.charCodeAt(i)) + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  const [min, max] = range(game.pet.natureRange);
  return min + (h % (max - min + 1));
}

export function createPet(id: string, name: string, userId: string, now: number, design: Design = {}): Pet {
  const clean = name.trim();
  if (!/^[A-Za-z][A-Za-z '-]{1,19}$/.test(clean)) throw new RuleError('name must be 2-20 letters');
  const kind = design.kind === 'person' ? 'person' : 'animal';
  const born = () => must(SPECIES[gene(id, 'species') % SPECIES.length]);
  const species = kind === 'person' ? 'person' : [design.species].find(Boolean) ?? born();
  if (kind === 'animal' && !SPECIES.includes(species)) throw new RuleError('unknown species');
  const color = [design.color].find(Boolean) ?? '#6b4226';
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw new RuleError('colour must look like #aabbcc');
  const trait = (t: Trait, salt: string) => {
    const chosen = design.traits?.[t];
    if (chosen === undefined) return gene(id, salt);
    const [min, max] = range(game.pet.natureRange);
    if (!(chosen >= min && chosen <= max)) throw new RuleError(`traits must be ${min} to ${max}`);
    return Math.round(chosen);
  };
  return {
    kind, species, color, environment: design.environment !== false, ...chosenBody(design.body),
    // Private until the guardians say otherwise.
    settings: defaultSettings(), proposals: [], seen: {},
    id, name: clean, bornAt: now, updatedAt: now,
    nature: { trust: trait('trust', 't'), confidence: trait('confidence', 'c'), kindness: trait('kindness', 'k'), sociability: trait('sociability', 's') },
    nurture: { trust: game.pet.startNurture, confidence: game.pet.startNurture, kindness: game.pet.startNurture, sociability: game.pet.startNurture },
    needs: { food: game.pet.startNeeds.food, energy: game.pet.startNeeds.energy, joy: game.pet.startNeeds.joy },
    arrangement: 'single', guardians: [{ userId, share: 1, joinedAt: now, days: [] }], invites: [],
    purse: 0, jobReadyAt: now, achievements: [],
  };
}

// The first level of every setting is the most private one, and is the default.
function defaultSettings(): Settings {
  const s: Record<string, unknown> = {};
  for (const k in settingLevels) s[k] = must(settingLevels[k])[0];
  return s as unknown as Settings;
}

// The "parent factor": presence against your agreed share, and how you treat them, over 7 days.
// Family shape (single, couple, co-parents) is never scored by itself.
export function guardianScore(g: Guardian, now: number): number {
  const today = dayOf(now);
  const recent = g.days.filter((d) => d.day > today - game.family.windowDays);
  const window = Math.min(game.family.windowDays, today - dayOf(g.joinedAt) + 1);
  const presence = Math.min(1, recent.length / Math.max(1, Math.round(window * g.share)));
  let warm = 0, harsh = 0;
  for (const d of recent) for (const a in d.done) {
    if (a === 'visit') continue;
    if (actions[a]?.harsh) harsh += must(d.done[a]); else warm += must(d.done[a]);
  }
  const warmth = warm + harsh === 0 ? 0.5 : warm / (warm + harsh);
  return (presence + warmth) / 2;
}
export const parentFactor = (pet: Pet, now: number) =>
  Math.round(100 * pet.guardians.reduce((sum, g) => sum + g.share * guardianScore(g, now), 0)) / 100;

export function award(pet: Pet, now: number): string[] {
  const facts = { stage: stage(pet, now), ageDays: ageDays(pet, now), parentFactor: parentFactor(pet, now), purse: pet.purse };
  const fresh = game.achievements
    .filter((a) => !pet.achievements.includes(a.id) && holds(a.when, facts))
    .map((a) => a.id);
  pet.achievements = pet.achievements.concat(fresh);
  return fresh;
}

export interface CareResult { counted: boolean; points: number; coins: number }

export function care(pet: Pet, userId: string, action: string, now: number): CareResult {
  advance(pet, now);
  alive(pet, now);
  const g = guardian(pet, userId);
  const rule = pick(actions, action, 'action');
  const today = dayOf(now);
  g.days = g.days.filter((d) => d.day > today - 14);
  let entry = g.days.find((d) => d.day === today);
  const firstToday = !entry;
  if (!entry) { entry = { day: today, done: {} }; g.days.push(entry); }
  const times = entry.done[action] ?? 0;
  const counted = times < rule.dailyCap;   // no farming points or stats by tapping
  let points = 0;
  if (counted) {
    entry.done[action] = times + 1;
    apply(pet, rule);
    for (const p of game.points) if (holds(p.when, { action })) points += p.points;
  }
  award(pet, now);
  return { counted, points, coins: firstToday ? game.dailyVisitCoins : 0 };
}

// Economy. Coins exist only in the world: they are never converted back to money.
export function work(pet: Pet, userId: string, job: string, now: number): number {
  advance(pet, now);
  alive(pet, now);
  guardian(pet, userId);
  const j = pick(jobs, job, 'job');
  if (!j.stages.includes(stage(pet, now))) throw new RuleError('wrong life stage for this job');
  if (now < pet.jobReadyAt) throw new RuleError('still resting from the last job');
  if (pet.needs.energy < j.energy) throw new RuleError('too tired');
  pet.needs.energy -= j.energy;
  const pay = j.pay + skillBonus(pet);
  pet.purse += pay;
  countJob(pet, job, pay);
  pet.jobReadyAt = now + j.cooldownHours * HOUR;
  award(pet, now);
  return pay;
}

// Returns the price the guardian's wallet must pay (0 when the pet pays from its purse).
export function buy(pet: Pet, userId: string, item: string, from: 'wallet' | 'purse', now: number): number {
  advance(pet, now);
  alive(pet, now);
  guardian(pet, userId);
  const it = pick(items, item, 'item');
  if (from === 'purse' && pet.purse < it.price) throw new RuleError('not enough coins in the purse');
  if (from === 'purse') spend(pet, it.price, now);
  apply(pet, it);
  return from === 'purse' ? 0 : it.price;
}
export * from './stock.ts';
