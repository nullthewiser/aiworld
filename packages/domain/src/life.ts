// What a guardian decides about a character's daily life: pocket money, spending, routines, limits and voice.
import rules from '../rules/life.json' with { type: 'json' };
import { choosePath, tryAbility, useAbility } from './abilities.ts';
import { cleanText } from './input.ts';
import { askAround, comeBack, finishExam, moveHome, ride, startExam, venture } from './outings.ts';
import { DOINGS, isDoing, type Doing } from './mind.ts';
import { RuleError, advance, alive, apply, dayOf, guardian, items as shop, must, pick, type Need, type Pet } from './pet.ts';

export interface Routine { need: Need; below: number; do: Doing }
export interface Limit { doing: Doing; awareness: string; by: string }
export interface Voice { pitch: number; rate: number }
export interface Life {
  allowanceDay?: number; dailySpend?: number; spent?: { day: number; coins: number };
  routines?: Routine[]; limits?: Limit[]; voice?: Voice; preferredName?: string; pronouns?: string; partners?: string;
  jobs?: Record<string, { times: number; earned: number }>;
  /** An expedition under way, and what earlier ones brought home. */
  away?: { to: string; until: number }; finds?: Record<string, number>;
  home?: string; movedDay?: number; rodeDay?: number; askedDay?: number; triedDay?: number;
  exam?: { course: string; until: number }; passed?: string[];
  /** How the last question or exam went. */
  answered?: 'learned' | 'nothing' | 'passed' | 'failed';
}
export const lifeRules = rules;

const life = (pet: Pet): Life => (pet.life ??= {});
export const whole = (value: unknown, min: number, max: number, what: string): number => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) throw new RuleError(`${what} must be from ${min} to ${max}`);
  return value;
};

/** Every coin a character spends goes through here, so a guardian's daily limit always holds. */
export function spend(pet: Pet, coins: number, now: number, what = 'that'): void {
  if (pet.purse < coins) throw new RuleError(`the purse cannot cover ${what}`);
  const last = life(pet).spent;
  const today = last?.day === dayOf(now) ? last.coins : 0;
  if (today + coins > (life(pet).dailySpend ?? rules.spendingMost)) throw new RuleError('that is over today’s spending limit');
  pet.purse -= coins;
  if (coins > 0) life(pet).spent = { day: dayOf(now), coins: today + coins };
}

export function countJob(pet: Pet, job: string, pay: number): void {
  const done = life(pet).jobs?.[job] ?? { times: 0, earned: 0 };
  life(pet).jobs = { ...life(pet).jobs, [job]: { times: done.times + 1, earned: done.earned + pay } };
}

/** The first routine whose need is low enough decides what they do by themselves. */
export const routineFor = (pet: Pet): Doing | undefined => pet.life?.routines?.find((r) => pet.needs[r.need] < r.below)?.do;

export const limitOn = (pet: Pet, doing: string): Limit | undefined => pet.life?.limits?.find((l) => l.doing === doing);

/** How much a character knows of its limits: nothing, that there is one, or who set it. */
export const toldLimits = (pet: Pet): string[] =>
  (pet.life?.limits ?? []).filter((l) => l.awareness !== 'nature').map((l) => (l.awareness === 'author' ? `Your guardian asks you not to ${l.doing}.` : `You are not to ${l.doing}.`));

const need = (value: unknown): Need => {
  if (value !== 'food' && value !== 'energy' && value !== 'joy') throw new RuleError('unknown need');
  return value;
};
const doing = (value: unknown): Doing => {
  if (typeof value !== 'string' || !isDoing(value)) throw new RuleError(`choose one of: ${DOINGS.join(', ')}`);
  return value;
};
const items = (value: unknown, most: number): Record<string, unknown>[] => {
  if (!Array.isArray(value) || value.length > most) throw new RuleError(`at most ${most}`);
  return value as Record<string, unknown>[];
};
const short = (value: unknown): string => {
  const text = typeof value === 'string' ? cleanText(value).trim() : '';
  if (text.length > 20) throw new RuleError('at most 20 characters');
  return text;
};

type Change = (pet: Pet, value: unknown, userId: string, now: number) => void;
const changes: Record<string, Change> = {
  allowance: (pet, _, __, now) => {
    if (life(pet).allowanceDay === dayOf(now)) throw new RuleError('pocket money comes once a day');
    if (pet.purse >= rules.allowance.upToPurse) throw new RuleError('the purse is full enough');
    life(pet).allowanceDay = dayOf(now);
    pet.purse = Math.min(rules.allowance.upToPurse, pet.purse + rules.allowance.coinsPerDay);
  },
  dailySpend: (pet, value) => { life(pet).dailySpend = whole(value, 0, rules.spendingMost, 'the daily limit'); },
  routines: (pet, value) => {
    life(pet).routines = items(value, rules.routines.most).map((r) => ({ need: need(r.need), below: whole(r.below, 1, 100, 'the level'), do: doing(r.do) }));
  },
  limits: (pet, value, userId) => {
    life(pet).limits = items(value, DOINGS.length).map((l) => {
      if (!rules.awareness.includes(String(l.awareness))) throw new RuleError('unknown awareness');
      return { doing: doing(l.doing), awareness: String(l.awareness), by: userId };
    });
  },
  voice: (pet, value) => {
    const v = (value ?? {}) as Record<string, unknown>;
    const within = (n: unknown, [min, max]: number[], what: string) => {
      if (typeof n !== 'number' || !(n >= must(min) && n <= must(max))) throw new RuleError(`the ${what} is out of range`);
      return n;
    };
    life(pet).voice = { pitch: within(v.pitch, rules.voice.pitch, 'pitch'), rate: within(v.rate, rules.voice.rate, 'speed') };
  },
  path: (pet, value, _, now) => { choosePath(pet, value, now); },
  ability: (pet, value, _, now) => { useAbility(pet, value, now); },
  preferredName: (pet, value) => { life(pet).preferredName = short(value); },
  pronouns: (pet, value) => { life(pet).pronouns = short(value); },
  partners: (pet, value) => { life(pet).partners = short(value); },
  venture: (pet, value, _, now) => { spend(pet, venture(pet, value, now), now, 'the journey'); },
  back: (pet, _, __, now) => { comeBack(pet, now); },
  ride: (pet, value, _, now) => { spend(pet, ride(pet, value, now), now, 'the ride'); },
  home: (pet, value, _, now) => { spend(pet, moveHome(pet, value, now), now, 'the move'); },
  ask: (pet, value, _, now) => { askAround(pet, value, now); },
  exam: (pet, value, _, now) => { startExam(pet, value, now); },
  answers: (pet, value, _, now) => { finishExam(pet, value, now); },
  trial: (pet, value, _, now) => {
    if (life(pet).triedDay === dayOf(now)) throw new RuleError('one try a day');
    tryAbility(pet, value);
    life(pet).triedDay = dayOf(now);
  },
  // Quicker for a fare, but never instant: half of what is left of the journey.
  hurry: (pet, _, __, now) => {
    const { activity, busyUntil = 0 } = pet;
    const left = (activity?.workFrom ?? 0) - now;
    if (!activity || left <= 0) throw new RuleError('not on a journey');
    spend(pet, rules.skip.fare, now, 'the fare');
    const saved = Math.round(left * (1 - rules.skip.share));
    activity.workFrom -= saved;
    pet.busyUntil = busyUntil - saved;
  },
};

export function decide(pet: Pet, userId: string, what: string, value: unknown, now: number): void {
  advance(pet, now);
  alive(pet, now);
  guardian(pet, userId);
  pick(changes, what, 'change')(pet, value, userId, now);
}

/** Goods held in a player's bag, used on a character they look after. */
export function useGoods(pet: Pet, userId: string, item: string, now: number): void {
  guardian(pet, userId);
  advance(pet, now);
  alive(pet, now);
  apply(pet, pick(shop, item, 'item'));
}
