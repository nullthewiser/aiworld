// Things a character goes and does: a scenic ride, moving house, asking a stranger, sitting an exam.
// Each checks first and changes last; what costs coins returns the price for the purse to pay.
import learning from '../rules/learning.json' with { type: 'json' };
import travel from '../rules/travel.json' with { type: 'json' };
import { roll } from './chance.ts';
import { lessonsLeft } from './learning.ts';
import type { Life } from './life.ts';
import { RuleError, apply, clamp, dayOf, must, pick, temperament, type Pet } from './pet.ts';

export const rides = travel.rides;
export const homes = travel.homes;
export const examMinutes = learning.exams.minutes;
const MINUTE = 60000;

const life = (pet: Pet): Life => (pet.life ??= {});

export function ride(pet: Pet, name: unknown, now: number): number {
  const route = pick(travel.rides, String(name), 'ride');
  if (life(pet).rodeDay === dayOf(now)) throw new RuleError('one ride a day');
  life(pet).rodeDay = dayOf(now);
  pet.needs.joy = clamp(pet.needs.joy + route.joy);
  return route.fare;
}

/** Moving closer to friends or further away: characters in one neighbourhood gain more from meeting. */
export function moveHome(pet: Pet, name: unknown, now: number): number {
  const home = String(name);
  const { names, everyDays, fare } = travel.homes;
  if (!names.includes(home)) throw new RuleError('unknown neighbourhood');
  if (life(pet).home === home) throw new RuleError('they already live there');
  const moved = life(pet).movedDay;
  if (moved !== undefined && dayOf(now) - moved < everyDays) throw new RuleError(`they can move every ${everyDays} days`);
  life(pet).home = home;
  life(pet).movedDay = dayOf(now);
  return fare;
}

export function neighbours(a: Pet, b: Pet): void {
  const home = a.life?.home;
  if (home === undefined || home !== b.life?.home) return;
  const gain = { needs: { joy: travel.homes.neighbourJoy } };
  apply(a, gain);
  apply(b, gain);
}

/** A stranger in town may pass on what they know, or may not know. */
export function askAround(pet: Pet, skill: unknown, now: number): void {
  const known = String(skill);
  if (!Object.values(learning.places).some((p) => p.skill === known)) throw new RuleError('nobody teaches that');
  if (temperament(pet).sociability < travel.asking.leastSociability) throw new RuleError(`${pet.name} is too shy to ask`);
  if (life(pet).askedDay === dayOf(now)) throw new RuleError('one question a day');
  life(pet).askedDay = dayOf(now);
  const told = roll(`ask${pet.id}${dayOf(now)}`)() < travel.asking.chance;
  life(pet).answered = told ? 'learned' : 'nothing';
  if (told) pet.lessons = { ...pet.lessons, [known]: (pet.lessons?.[known] ?? 0) + 1 };
}

const answers = learning.exams.answers as Record<string, number[]>;

export function startExam(pet: Pet, course: unknown, now: number): void {
  const name = String(course);
  pick(answers, name, 'course');
  if (lessonsLeft(pet, name) > 0) throw new RuleError('finish the lessons first');
  if (life(pet).passed?.includes(name)) throw new RuleError('already passed');
  life(pet).exam = { course: name, until: now + learning.exams.minutes * MINUTE };
}

export function finishExam(pet: Pet, given: unknown, now: number): void {
  const sitting = life(pet).exam;
  if (!sitting) throw new RuleError('no exam has been started');
  delete life(pet).exam;
  const right = must(answers[sitting.course]);
  const all = Array.isArray(given) && given.length === right.length && right.every((answer, i) => given[i] === answer);
  life(pet).answered = now <= sitting.until && all ? 'passed' : 'failed';
  if (life(pet).answered === 'passed') life(pet).passed = [...(life(pet).passed ?? []), sitting.course];
}
