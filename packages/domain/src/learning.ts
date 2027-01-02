// Places with opening hours and fees, where a character picks up skills that raise what jobs pay.
import rules from '../rules/learning.json' with { type: 'json' };
import { spend } from './life.ts';
import { HOUR, RuleError, advance, alive, guardian, pick, stage, type Pet } from './pet.ts';

export const lessons = rules.places;
export type Lesson = keyof typeof rules.places;

/** offsetMinutes: how far the player's clock is ahead of UTC, so hours are their own. */
export function isOpen(place: Lesson, now: number, offsetMinutes: number): boolean {
  const hour = new Date(now + offsetMinutes * 60000).getUTCHours();
  const { opens, closes } = rules.places[place];
  return hour >= opens && hour < closes;
}

export function skillLevels(pet: Pet): Record<string, number> {
  const levels: Record<string, number> = {};
  for (const [skill, done] of Object.entries(pet.lessons ?? {})) levels[skill] = Math.floor(done / rules.lessonsPerLevel);
  return levels;
}

export const skillBonus = (pet: Pet): number => rules.payPerLevel * Object.values(skillLevels(pet)).reduce((a, b) => a + b, 0);

// Whether the place will have them now, before whether they can manage it.
function admits(pet: Pet, place: Lesson, offsetMinutes: number, now: number): void {
  const rule = rules.places[place];
  // No clock on earth is further from UTC than this.
  if (!(Number.isInteger(offsetMinutes) && offsetMinutes >= -720 && offsetMinutes <= 840)) throw new RuleError('unknown time zone');
  if (!rules.stages.includes(stage(pet, now))) throw new RuleError(`${pet.name} is too young`);
  if (!isOpen(place, now, offsetMinutes)) throw new RuleError(`the ${place} is open from ${rule.opens}:00 to ${rule.closes}:00`);
}

/** How many have come to a place in the hour under way. */
export interface Seats { hour: number; taken: number }

/** A place only has room for so many an hour; throws once it is full. */
export function takeSeat(place: Lesson, seats: Seats | undefined, now: number): Seats {
  const hour = Math.floor(now / HOUR);
  const taken = seats?.hour === hour ? seats.taken : 0;
  if (taken >= rules.places[place].seats) throw new RuleError(`the ${place} is full until the next hour`);
  return { hour, taken: taken + 1 };
}

export function attend(pet: Pet, userId: string, place: string, offsetMinutes: number, now: number): void {
  advance(pet, now);
  alive(pet, now);
  guardian(pet, userId);
  const rule = pick(rules.places, place, 'place');
  admits(pet, place as Lesson, offsetMinutes, now);
  if (now < (pet.lessonReadyAt ?? 0)) throw new RuleError('still taking in the last lesson');
  if (pet.needs.energy < rule.energy) throw new RuleError(`${pet.name} is too tired`);
  spend(pet, rule.fee, now, 'the fee');
  pet.needs.energy -= rule.energy;
  pet.lessons = { ...pet.lessons, [rule.skill]: (pet.lessons?.[rule.skill] ?? 0) + 1 };
  pet.lessonReadyAt = now + rules.restHours * HOUR;
}

export const courses: Record<string, Record<string, number>> = rules.courses;

/** Lessons still needed to finish a course; none left means they hold its certificate. */
export function lessonsLeft(pet: Pick<Pet, 'lessons'>, course: string): number {
  return Object.entries(courses[course] ?? {}).reduce((sum, [skill, level]) => sum + Math.max(0, level * rules.lessonsPerLevel - (pet.lessons?.[skill] ?? 0)), 0);
}

export const certificates = (pet: Pick<Pet, 'lessons'>): string[] => Object.keys(courses).filter((course) => lessonsLeft(pet, course) === 0);

/** Work that fits what they have learnt so far. */
export const careers: Record<string, Record<string, number>> = rules.careers;
export const careersFor = (skills: Record<string, number>): string[] =>
  Object.entries(careers)
    .filter(([, needs]) => Object.entries(needs).every(([skill, level]) => (skills[skill] ?? 0) >= level))
    .map(([career]) => career);

/** Careers a pair could reach together that this one cannot alone, with who would help. */
export function teamCareers(mine: Record<string, number>, others: { name: string; skills?: Record<string, number> }[]): { career: string; with: string }[] {
  const alone = careersFor(mine);
  const found: { career: string; with: string }[] = [];
  for (const other of others) {
    const together: Record<string, number> = { ...mine };
    for (const [skill, level] of Object.entries(other.skills ?? {})) together[skill] = Math.max(together[skill] ?? 0, level);
    const theirs = careersFor(other.skills ?? {});
    for (const career of careersFor(together)) {
      if (!alone.includes(career) && !theirs.includes(career) && !found.some((f) => f.career === career)) found.push({ career, with: other.name });
    }
  }
  return found;
}

/** The course they are closest to finishing, offered and never forced. */
export function suggestedCourse(pet: Pick<Pet, 'lessons'>): { course: string; left: number } | undefined {
  return Object.keys(courses).map((course) => ({ course, left: lessonsLeft(pet, course) })).filter((c) => c.left > 0).sort((a, b) => a.left - b.left)[0];
}
