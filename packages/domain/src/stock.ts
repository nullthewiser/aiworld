// Ready-made characters to start from and ready-made skills to teach. All of it can be changed afterwards.
import mind from '../rules/mind.json' with { type: 'json' };
import skills from '../rules/skills.json' with { type: 'json' };
import stock from '../rules/stock.json' with { type: 'json' };
import type { Design } from './pet.ts';

export interface StockCharacter { id: string; /** In English, French and Spanish. */ title: string[]; kind: 'animal' | 'person'; species?: string; color: string; traits: NonNullable<Required<Design>['traits']> }
export const stockCharacters = stock as unknown as StockCharacter[];

/** The platform's own skills: plain instructions, in English, French and Spanish. */
export const readySkills: { id: string; title: string[]; text: string[] }[] = skills;

/** What they have been taught with this added on its own line, or nothing when there is no room left. */
export function withSkill(notes: string, text: string): string | undefined {
  const all = [notes, text].filter(Boolean).join('\n');
  return all.length > mind.limits.notes ? undefined : all;
}
