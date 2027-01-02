// A character and what time does to it. Everything else in the rules builds on this.
import type { Calling } from './abilities.ts';
import type { Life } from './life.ts';
import { familiarity, spendTime } from './places.ts';
import jsonLogic from 'json-logic-js';
import game from '../rules/game.json' with { type: 'json' };
import policies from '../rules/policies.json' with { type: 'json' };
import growth from '../rules/growth.json' with { type: 'json' };
import { mind } from './mind.ts';

export const DAY = 86400000;
export const HOUR = 3600000;
export { game, policies };

export type ActionName = keyof typeof game.actions;
export type Need = 'food' | 'energy' | 'joy';
export type Trait = 'trust' | 'confidence' | 'kindness' | 'sociability';
export type Arrangement = 'single' | 'couple' | 'co-parents';

export interface CareDay { day: number; done: Record<string, number> }
export interface Guardian { userId: string; share: number; joinedAt: number; days: CareDay[] }
export interface Invite { userId: string; from: string; share: number; arrangement: Arrangement }
export type Visits = 'nobody' | 'friends' | 'anyone';
export interface Settings { visits: Visits; gestures: boolean; meet: boolean; blockWorld: boolean; /** Lends a hand to other people’s shared builds while out exploring. */ builds?: boolean }
export interface Design {
  kind?: 'animal' | 'person'; species?: string; color?: string;
  traits?: Partial<Record<Trait, number>>;  // leave out for a random personality
  environment?: boolean;               // false: upbringing never changes the personality
  /** A body from an installed pack, by its model file. */
  body?: string;
}
/** The action under way: when the work itself begins (after any journey), and where they set out from. */
export interface Activity { workFrom: number; from?: string }
/** How their guardians want their own AI loop to run. */
export interface Pace { thoughtsPerHour: number; /** Their allowance for one day. None set means no limit of its own. */ thoughtsPerDay?: number; memoryBytes: number; notes: string }
/** What a day of their loop used, as reported by whoever runs it. */
export interface LoopDay { day: number; actions: number; thoughts: number; inputTokens: number; outputTokens: number; /** Thoughts decided by the guardian's own harness. */ own?: number }
/** Something a guardian said to them lately. */
interface Heard { at: number; by: string; text: string }
export interface Companion { kind: string; since: number }
/** How they came across on a day. */
export interface Past { day: number; temperament: Record<Trait, number> }
export interface Happening { type: 'born' | 'befriended' | 'young' | 'went' | 'met' | 'helped'; at: number; about: string }
export interface Pet {
  calling?: Calling;
  /** What their guardians decided about daily life. */
  life?: Life;
  /** Finished visits of their own, by place. */
  visits?: Record<string, number>;
  /** Lessons taken, by skill. */
  lessons?: Record<string, number>; lessonReadyAt?: number;
  diary?: Happening[];
  companions?: Companion[]; triedDay?: number; bredAt?: number; parents?: string[]; history?: Past[];
  heard?: Heard[];
  kind: 'animal' | 'person'; species: string; color: string; environment: boolean;
  settings: Settings; proposals: { key: keyof Settings; value: unknown; approvals: string[] }[];
  seen: Record<string, number>;
  id: string; name: string; bornAt: number; updatedAt: number;
  body?: string;
  nature: Record<Trait, number>; nurture: Record<Trait, number>; needs: Record<Need, number>;
  arrangement: Arrangement; guardians: Guardian[]; invites: Invite[];
  purse: number; jobReadyAt: number; achievements: string[];
  doing?: string; busyUntil?: number;
  /** Present until the action has paid out. */
  activity?: Activity;
  /** Where they are, or are heading. */
  at?: string; pace?: Pace; loop?: LoopDay[];
  /** The day they last lent a hand. */
  lentOn?: number;
}

export class RuleError extends Error {
  constructor(message: string) { super(message); Object.setPrototypeOf(this, RuleError.prototype); }
}

export const clamp = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, n));
/** Rule data that must exist; a missing entry is a broken rules file. */
export function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('missing rule data');
  return value;
}
export const range = (r: number[]): [number, number] => [must(r[0]), must(r[1])];
export const dayOf = (now: number) => Math.floor(now / DAY);

export const SPECIES = game.species;

// The rule files, read as the shapes the engine works with.
export interface Effect { needs?: Partial<Record<Need, number>>; nurture?: Partial<Record<Trait, number>> }
export interface Action extends Effect { dailyCap: number; harsh?: boolean }
export interface Job { stages: string[]; pay: number; energy: number; cooldownHours: number }
export const actions: Record<string, Action> = game.actions;
export const items: Record<string, Effect & { price: number }> = game.items;
export const jobs: Record<string, Job> = game.jobs;
export const gestures: Record<string, Effect> = game.social.gestures;
const hourly: Record<string, { change: number; floor?: number }> = game.time.hourly;
export const settingLevels: Record<string, unknown[]> = policies.settings;
export const holds = (rule: object, facts: object): boolean => Boolean(jsonLogic.apply(rule, facts));
export const own = (table: object, key: string) => Object.prototype.hasOwnProperty.call(table, key);
/** An entry a player named; unknown names are refused. */
export function pick<T>(table: Record<string, T>, key: string, what: string): T {
  if (!own(table, key)) throw new RuleError('unknown ' + what);
  return must(table[key]);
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

const ownActions = mind.actions as Record<string, { at?: string; needs: Partial<Record<Need, number>> }>;

/** Pays what the action under way has earned by `until`, once. The journey there earns nothing. */
export function earn(pet: Pet, activity: Activity, until: number): void {
  const doing = String(pet.doing);
  const whole = Number(pet.busyUntil) - activity.workFrom;
  const done = clamp(until - activity.workFrom, 0, whole);
  const { at, needs } = must(ownActions[doing]);
  const changes = helped(pet, needs, familiarity(pet, at));
  if (at && done === whole) spendTime(pet, at);
  for (const key in changes) {
    const need = key as Need, full = must(changes[need]), value = pet.needs[need];
    // Rounding down shrinks gains and grows costs, so stopping and starting again never pays more than finishing.
    const change = Math.floor((full * done) / whole);
    // On their own they only reach the cap; anything above it, from a guardian, is left alone.
    pet.needs[need] = full > 0 ? Math.max(value, Math.min(mind.selfCap, value + change)) : Math.max(0, value + change);
  }
  delete pet.activity;
}

const helpers = growth.creatures as Record<string, { skill: string; bonus: number }>;

// Knowing the place adds to every gain there; a companion adds to whatever it is good at.
function helped(pet: Pet, needs: Partial<Record<Need, number>>, known: number): Partial<Record<Need, number>> {
  const more = { ...needs };
  for (const key in more) {
    const need = key as Need, by = must(more[need]);
    if (by > 0) more[need] = by + known;
  }
  for (const c of pet.companions ?? []) {
    const { skill, bonus } = must(helpers[c.kind]);
    const need = skill as Need, gain = more[need] ?? 0;
    if (gain > 0) more[need] = gain + bonus;
  }
  return more;
}

// Time passing. An action that has run its course pays out as of the moment it ended.
export function advance(pet: Pet, now: number): void {
  const ends = pet.busyUntil ?? 0;
  if (pet.activity && now >= ends) {
    elapse(pet, ends);
    earn(pet, pet.activity, ends);
  }
  elapse(pet, now);
  remember(pet, now);
}

// One entry for each day on which they had changed.
function remember(pet: Pet, now: number): void {
  const past = pet.history ?? [];
  const mix = temperament(pet), last = past[past.length - 1];
  if (last && (last.day === dayOf(now) || JSON.stringify(last.temperament) === JSON.stringify(mix))) return;
  pet.history = [...past, { day: dayOf(now), temperament: mix }].slice(-growth.historyDays);
}

// Absence is felt but capped: needs and trust have floors, and nobody dies of neglect.
function elapse(pet: Pet, now: number): void {
  const hours = Math.floor((now - pet.updatedAt) / HOUR);
  if (hours <= 0) return;
  const floor = (value: number, loss: number, min: number) => Math.max(Math.min(value, min), value - loss);
  for (const k in hourly) {
    const rule = must(hourly[k]), need = k as Need;
    pet.needs[need] = rule.change < 0 ? floor(pet.needs[need], -rule.change * hours, must(rule.floor)) : clamp(pet.needs[need] + rule.change * hours);
  }
  const from = dayOf(pet.updatedAt), to = dayOf(now);
  for (let day = from; day < to && day < from + 60; day++) {
    const visited = pet.guardians.some((g) => g.days.some((d) => d.day === day));
    if (!visited && pet.environment) pet.nurture.trust = floor(pet.nurture.trust, game.time.trustLostPerMissedDay, game.time.trustFloor);
  }
  pet.updatedAt += hours * HOUR;
}

// Nature and nurture together.
export function temperament(pet: Pet): Record<Trait, number> {
  const mix = (t: Trait) => Math.round(pet.nature[t] * game.pet.natureWeight + pet.nurture[t] * (1 - game.pet.natureWeight));
  return { trust: mix('trust'), confidence: mix('confidence'), kindness: mix('kindness'), sociability: mix('sociability') };
}

export function alive(pet: Pet, now: number) {
  if (retired(pet, now)) throw new RuleError(pet.name + ' has retired to the memory garden');
}
export function guardian(pet: Pet, userId: string): Guardian {
  const g = pet.guardians.find((x) => x.userId === userId);
  if (!g) throw new RuleError('you are not a guardian');
  return g;
}
export function apply(pet: Pet, effect: Effect) {
  const needs: Partial<Record<string, number>> = effect.needs ?? {};
  const nurture: Partial<Record<string, number>> = effect.nurture ?? {};
  for (const k in needs) pet.needs[k as Need] = clamp(pet.needs[k as Need] + must(needs[k]));
  if (pet.environment) for (const k in nurture) pet.nurture[k as Trait] = clamp(pet.nurture[k as Trait] + must(nurture[k]));
}

