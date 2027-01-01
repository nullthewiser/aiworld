// Pure rules engine: no network, database or clock. Every number and policy lives in ../rules/*.json.
import jsonLogic from 'json-logic-js';
import game from '../rules/game.json' with { type: 'json' };
import policies from '../rules/policies.json' with { type: 'json' };

export const DAY = 86400000;
export const HOUR = 3600000;
export { game, policies };
export * from './access.ts';
export * from './ai.ts';
export * from './mind.ts';
import { isDoing, mind } from './mind.ts';
export * from './world.ts';
export type * from './protocol.ts';

export type ActionName = keyof typeof game.actions;
export type Need = 'food' | 'energy' | 'joy';
export type Trait = 'trust' | 'confidence' | 'kindness' | 'sociability';
export type Arrangement = 'single' | 'couple' | 'co-parents';

export interface CareDay { day: number; done: { [action: string]: number } }
export interface Guardian { userId: string; share: number; joinedAt: number; days: CareDay[] }
export interface Invite { userId: string; from: string; share: number; arrangement: Arrangement }
export type Visits = 'nobody' | 'friends' | 'anyone';
export interface Settings { visits: Visits; gestures: boolean; meet: boolean }
export interface Design {
  kind?: 'animal' | 'person'; species?: string; color?: string;
  traits?: { [t in Trait]?: number };  // leave out for a random personality
  environment?: boolean;               // false: upbringing never changes the personality
}
export interface Pet {
  kind: 'animal' | 'person'; species: string; color: string; environment: boolean;
  settings: Settings; proposals: { key: keyof Settings; value: any; approvals: string[] }[];
  seen: { [key: string]: number };
  id: string; name: string; bornAt: number; updatedAt: number;
  nature: { [t in Trait]: number }; nurture: { [t in Trait]: number }; needs: { [n in Need]: number };
  arrangement: Arrangement; guardians: Guardian[]; invites: Invite[];
  purse: number; jobReadyAt: number; achievements: string[];
  doing?: string; busyUntil?: number;
}

export class RuleError extends Error {
  constructor(message: string) { super(message); Object.setPrototypeOf(this, RuleError.prototype); }
}

const clamp = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, n));
/** Rule data that must exist; a missing entry is a broken rules file. */
export function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('missing rule data');
  return value;
}
const range = (r: number[]): [number, number] => [must(r[0]), must(r[1])];
const dayOf = (now: number) => Math.floor(now / DAY);

// Nature: fixed at birth, derived from the id so it cannot be rerolled by a client.
function gene(id: string, salt: string): number {
  let h = 2166136261;
  const s = id + salt;
  for (let i = 0; i < s.length; i++) h = ((h ^ s.charCodeAt(i)) + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  const [min, max] = range(game.pet.natureRange);
  return min + (h % (max - min + 1));
}

export const SPECIES = game.species;

export function createPet(id: string, name: string, userId: string, now: number, design: Design = {}): Pet {
  const clean = name.trim();
  if (!/^[A-Za-z][A-Za-z '-]{1,19}$/.test(clean)) throw new RuleError('name must be 2-20 letters');
  const kind = design.kind === 'person' ? 'person' : 'animal';
  const species = kind === 'person' ? 'person' : design.species || must(SPECIES[gene(id, 'species') % SPECIES.length]);
  if (kind === 'animal' && SPECIES.indexOf(species) < 0) throw new RuleError('unknown species');
  const color = design.color || '#6b4226';
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw new RuleError('colour must look like #aabbcc');
  const trait = (t: Trait, salt: string) => {
    const chosen = design.traits && design.traits[t];
    if (chosen === undefined) return gene(id, salt);
    const [min, max] = range(game.pet.natureRange);
    if (!(chosen >= min && chosen <= max)) throw new RuleError('traits must be ' + min + ' to ' + max);
    return Math.round(chosen);
  };
  return {
    kind, species, color, environment: design.environment !== false,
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
  const s: any = {};
  for (const k in policies.settings) s[k] = (policies.settings as any)[k][0];
  return s;
}

export const ageDays = (pet: Pet, now: number) => Math.floor((now - pet.bornAt) / DAY);
export const lifespanDays = (pet: Pet) => {
  const l = game.pet.lifespan;
  return l.baseDays + Math.round((pet.nature.confidence - 50) / l.confidenceDivisor) + Math.round((pet.nurture.trust - 50) / l.trustDivisor);
};
export const retired = (pet: Pet, now: number) => ageDays(pet, now) >= lifespanDays(pet);
export function stage(pet: Pet, now: number): string {
  let name = must(game.stages[0]).name;
  for (const s of game.stages) if (ageDays(pet, now) >= s.fromDay) name = s.name;
  return name;
}

// Time passing. Absence is felt but capped: needs and trust have floors, and nobody dies of neglect.
export function advance(pet: Pet, now: number): void {
  const hours = Math.floor((now - pet.updatedAt) / HOUR);
  if (hours <= 0) return;
  const floor = (value: number, loss: number, min: number) => Math.max(Math.min(value, min), value - loss);
  for (const k in game.time.hourly) {
    const rule = (game.time.hourly as any)[k], need = k as Need;
    pet.needs[need] = rule.change < 0 ? floor(pet.needs[need], -rule.change * hours, rule.floor) : clamp(pet.needs[need] + rule.change * hours);
  }
  const from = dayOf(pet.updatedAt), to = dayOf(now);
  for (let day = from; day < to && day < from + 60; day++) {
    const visited = pet.guardians.some((g) => g.days.some((d) => d.day === day));
    if (!visited && pet.environment) pet.nurture.trust = floor(pet.nurture.trust, game.time.trustLostPerMissedDay, game.time.trustFloor);
  }
  pet.updatedAt += hours * HOUR;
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
    if ((game.actions as any)[a] && (game.actions as any)[a].harsh) harsh += must(d.done[a]); else warm += must(d.done[a]);
  }
  const warmth = warm + harsh === 0 ? 0.5 : warm / (warm + harsh);
  return (presence + warmth) / 2;
}
export const parentFactor = (pet: Pet, now: number) =>
  Math.round(100 * pet.guardians.reduce((sum, g) => sum + g.share * guardianScore(g, now), 0)) / 100;

// Nature and nurture together.
export function temperament(pet: Pet): { [t in Trait]: number } {
  const mix = (t: Trait) => Math.round(pet.nature[t] * game.pet.natureWeight + pet.nurture[t] * (1 - game.pet.natureWeight));
  return { trust: mix('trust'), confidence: mix('confidence'), kindness: mix('kindness'), sociability: mix('sociability') };
}

function alive(pet: Pet, now: number) {
  if (retired(pet, now)) throw new RuleError(pet.name + ' has retired to the memory garden');
}
function guardian(pet: Pet, userId: string): Guardian {
  const g = pet.guardians.filter((x) => x.userId === userId)[0];
  if (!g) throw new RuleError('you are not a guardian');
  return g;
}
function apply(pet: Pet, effect: { needs?: object; nurture?: object }) {
  const needs = (effect.needs || {}) as { [k: string]: number };
  const nurture = (effect.nurture || {}) as { [k: string]: number };
  for (const k in needs) pet.needs[k as Need] = clamp(pet.needs[k as Need] + must(needs[k]));
  if (pet.environment) for (const k in nurture) pet.nurture[k as Trait] = clamp(pet.nurture[k as Trait] + must(nurture[k]));
}

export function award(pet: Pet, now: number): string[] {
  const facts = { stage: stage(pet, now), ageDays: ageDays(pet, now), parentFactor: parentFactor(pet, now), purse: pet.purse };
  const fresh = game.achievements
    .filter((a) => pet.achievements.indexOf(a.id) < 0 && jsonLogic.apply(a.when as any, facts))
    .map((a) => a.id);
  pet.achievements = pet.achievements.concat(fresh);
  return fresh;
}

export interface CareResult { counted: boolean; points: number; coins: number }

export function care(pet: Pet, userId: string, action: string, now: number): CareResult {
  advance(pet, now);
  alive(pet, now);
  const g = guardian(pet, userId);
  if (!Object.prototype.hasOwnProperty.call(game.actions, action)) throw new RuleError('unknown action');
  const rule = game.actions[action as ActionName] as { dailyCap: number; needs: object; nurture: object };
  const today = dayOf(now);
  g.days = g.days.filter((d) => d.day > today - 14);
  let entry = g.days.filter((d) => d.day === today)[0];
  const firstToday = !entry;
  if (!entry) { entry = { day: today, done: {} }; g.days.push(entry); }
  const times = entry.done[action] || 0;
  const counted = times < rule.dailyCap;   // no farming points or stats by tapping
  let points = 0;
  if (counted) {
    entry.done[action] = times + 1;
    apply(pet, rule);
    for (const p of game.points) if (jsonLogic.apply(p.when as any, { action })) points += p.points;
  }
  award(pet, now);
  return { counted, points, coins: firstToday ? game.dailyVisitCoins : 0 };
}

// Social contact. Everything here is off until the guardians turn it on.
export interface Relation { friend: boolean; blocked: boolean }

// Who may do what is decided by rules/policies.json.
export function allowed(policy: keyof typeof policies.allow, pet: Pet, userId: string, r: Relation, other?: Pet): boolean {
  return !!jsonLogic.apply(policies.allow[policy] as any, {
    isGuardian: pet.guardians.some((g) => g.userId === userId),
    isInvited: pet.invites.some((i) => i.userId === userId),
    isFriend: r.friend, isBlocked: r.blocked, settings: pet.settings, otherSettings: other ? other.settings : {},
  });
}
export const canSee = (pet: Pet, userId: string, r: Relation) => allowed('see', pet, userId, r);
// Once a day per key, with a daily ceiling so a crowd cannot reshape a personality.
function once(pet: Pet, key: string, now: number): boolean {
  const today = dayOf(now);
  for (const k in pet.seen) if (must(pet.seen[k]) < today) delete pet.seen[k];
  if (pet.seen[key] === today || Object.keys(pet.seen).length >= game.social.dailyEncounterLimit) return false;
  pet.seen[key] = today;
  return true;
}
function outsider(pet: Pet, userId: string, now: number) {
  advance(pet, now);
  alive(pet, now);
  if (pet.guardians.some((g) => g.userId === userId)) throw new RuleError('guardians use care actions');
}
export function visit(pet: Pet, userId: string, now: number, r: Relation): boolean {
  outsider(pet, userId, now);
  if (!allowed('visit', pet, userId, r)) throw new RuleError('visits are not open to you');
  if (!once(pet, 'visit:' + userId, now)) return false;
  apply(pet, game.social.visit);
  return true;
}
// Fixed gestures instead of free text, until there is moderation.
export function gesture(pet: Pet, userId: string, name: string, now: number, r: Relation): boolean {
  outsider(pet, userId, now);
  if (!allowed('gesture', pet, userId, r)) throw new RuleError('gestures are not open to you');
  if (!Object.prototype.hasOwnProperty.call(game.social.gestures, name)) throw new RuleError('unknown gesture');
  if (!once(pet, 'gesture:' + userId, now)) return false;
  apply(pet, game.social.gestures[name as keyof typeof game.social.gestures]);
  return true;
}
// Two animals meet: each is nudged a little towards the other's kindness.
export function meet(a: Pet, b: Pet, now: number, r: Relation): boolean {
  if (a.id === b.id) throw new RuleError('pick two different pets');
  advance(a, now); advance(b, now); alive(a, now); alive(b, now);
  if (!allowed('meet', a, '', r, b)) throw new RuleError('both homes must allow meetings, and be friends');
  const ka = temperament(a).kindness, kb = temperament(b).kindness;
  if (a.seen['meet:' + b.id] === dayOf(now) || b.seen['meet:' + a.id] === dayOf(now)) return false;
  if (!once(a, 'meet:' + b.id, now) || !once(b, 'meet:' + a.id, now)) return false;
  const pull = game.social.meet.kindnessPull;
  apply(a, game.social.meet);
  apply(b, game.social.meet);
  apply(a, { nurture: { kindness: kb > ka ? pull : kb < ka ? -pull : 0 } });
  apply(b, { nurture: { kindness: ka > kb ? pull : ka < kb ? -pull : 0 } });
  return true;
}

// Tightening privacy takes effect at once; opening up needs every guardian to agree.
export function setSetting(pet: Pet, userId: string, key: string, value: any): boolean {
  guardian(pet, userId);
  const levels = policies.settings as { [k: string]: any[] };
  if (!Object.prototype.hasOwnProperty.call(levels, key) || must(levels[key]).indexOf(value) < 0) throw new RuleError('unknown setting');
  const k = key as keyof Settings;
  const tighter = must(levels[key]).indexOf(value) <= must(levels[key]).indexOf(pet.settings[k]);
  let p = pet.proposals.filter((x) => x.key === k && x.value === value)[0];
  if (!tighter) {
    if (!p) { p = { key: k, value, approvals: [] }; pet.proposals.push(p); }
    const approvals = p.approvals;
    if (approvals.indexOf(userId) < 0) approvals.push(userId);
    if (!pet.guardians.every((g) => approvals.indexOf(g.userId) >= 0)) return false;
  }
  (pet.settings as any)[k] = value;
  pet.proposals = pet.proposals.filter((x) => x.key !== k);
  return true;
}

// Co-parenting needs consent from both sides.
export function invite(pet: Pet, from: string, userId: string, share: number, arrangement: Arrangement): void {
  guardian(pet, from);
  if (arrangement !== 'couple' && arrangement !== 'co-parents') throw new RuleError('arrangement must be couple or co-parents');
  const f = game.family;
  if (!(share >= f.minShare && share <= f.maxShare)) throw new RuleError('share must be between ' + f.minShare + ' and ' + f.maxShare);
  if (pet.guardians.some((g) => g.userId === userId)) throw new RuleError('already a guardian');
  if (pet.guardians.length >= game.family.maxGuardians) throw new RuleError('too many guardians');
  pet.invites = pet.invites.filter((i) => i.userId !== userId).concat({ userId, from, share, arrangement });
}
export function accept(pet: Pet, userId: string, now: number): void {
  advance(pet, now);
  const offer = pet.invites.filter((i) => i.userId === userId)[0];
  if (!offer) throw new RuleError('no invitation');
  if (pet.guardians.length >= game.family.maxGuardians) throw new RuleError('too many guardians');
  for (const g of pet.guardians) g.share *= 1 - offer.share;
  pet.guardians.push({ userId, share: offer.share, joinedAt: now, days: [] });
  pet.arrangement = offer.arrangement;
  pet.invites = pet.invites.filter((i) => i.userId !== userId);
}
export function leave(pet: Pet, userId: string): void {
  guardian(pet, userId);
  if (pet.guardians.length === 1) throw new RuleError('the last guardian cannot leave');
  pet.guardians = pet.guardians.filter((g) => g.userId !== userId);
  const total = pet.guardians.reduce((s, g) => s + g.share, 0);
  for (const g of pet.guardians) g.share /= total;
  if (pet.guardians.length === 1) pet.arrangement = 'single';
  pet.invites = pet.invites.filter((i) => i.from !== userId);
  for (const p of pet.proposals) p.approvals = p.approvals.filter((id) => id !== userId);
}

// Economy. Coins exist only in the world: they are never converted back to money.
export function work(pet: Pet, userId: string, job: string, now: number): number {
  advance(pet, now);
  alive(pet, now);
  guardian(pet, userId);
  if (!Object.prototype.hasOwnProperty.call(game.jobs, job)) throw new RuleError('unknown job');
  const j = game.jobs[job as keyof typeof game.jobs];
  if (j.stages.indexOf(stage(pet, now)) < 0) throw new RuleError('wrong life stage for this job');
  if (now < pet.jobReadyAt) throw new RuleError('still resting from the last job');
  if (pet.needs.energy < j.energy) throw new RuleError('too tired');
  pet.needs.energy -= j.energy;
  pet.purse += j.pay;
  pet.jobReadyAt = now + j.cooldownHours * HOUR;
  award(pet, now);
  return j.pay;
}

// Returns the price the guardian's wallet must pay (0 when the pet pays from its purse).
export function buy(pet: Pet, userId: string, item: string, from: 'wallet' | 'purse', now: number): number {
  advance(pet, now);
  alive(pet, now);
  guardian(pet, userId);
  if (!Object.prototype.hasOwnProperty.call(game.items, item)) throw new RuleError('unknown item');
  const it = game.items[item as keyof typeof game.items];
  if (from === 'purse' && pet.purse < it.price) throw new RuleError('not enough coins in the purse');
  if (from === 'purse') pet.purse -= it.price;
  apply(pet, it);
  return from === 'purse' ? 0 : it.price;
}

// A character's own life. It keeps them going; it never counts as care from a guardian,
// so it changes no upbringing, points or coins.
export function liveOn(pet: Pet, userId: string, doing: string, now: number): void {
  advance(pet, now);
  if (retired(pet, now)) throw new RuleError(pet.name + ' has retired to the memory garden');
  if (!pet.guardians.some((g) => g.userId === userId)) throw new RuleError('you are not a guardian');
  if (!isDoing(doing)) throw new RuleError('unknown action');
  if (now < (pet.busyUntil ?? 0)) throw new RuleError('still busy');
  const rule = mind.actions[doing];
  const needs = rule.needs as Partial<Record<Need, number>>;
  for (const key in needs) {
    const need = key as Need, change = must(needs[need]), value = pet.needs[need];
    // On their own they only reach the cap; anything above it, from a guardian, is left alone.
    pet.needs[need] = change > 0 ? Math.max(value, Math.min(mind.selfCap, value + change)) : Math.max(0, value + change);
  }
  pet.doing = doing;
  pet.busyUntil = now + rule.seconds * 1000;
}
