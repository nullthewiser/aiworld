// Places with opening hours and fees, where a character picks up skills that raise what jobs pay.
import rules from '../rules/learning.json' with { type: 'json' };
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

export function attend(pet: Pet, userId: string, place: string, offsetMinutes: number, now: number): void {
  advance(pet, now);
  alive(pet, now);
  guardian(pet, userId);
  const rule = pick(rules.places, place, 'place');
  admits(pet, place as Lesson, offsetMinutes, now);
  if (now < (pet.lessonReadyAt ?? 0)) throw new RuleError('still taking in the last lesson');
  if (pet.needs.energy < rule.energy) throw new RuleError(`${pet.name} is too tired`);
  if (pet.purse < rule.fee) throw new RuleError('the purse cannot cover the fee');
  pet.purse -= rule.fee;
  pet.needs.energy -= rule.energy;
  pet.lessons = { ...pet.lessons, [rule.skill]: (pet.lessons?.[rule.skill] ?? 0) + 1 };
  pet.lessonReadyAt = now + rules.restHours * HOUR;
}
