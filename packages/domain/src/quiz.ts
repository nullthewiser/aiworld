// An optional questionnaire that suggests starting traits. Answers are never stored. It is a game, not a diagnosis.
import rules from '../rules/quiz.json' with { type: 'json' };
import game from '../rules/game.json' with { type: 'json' };
import { clamp, type Trait } from './pet.ts';

export const quizItems = rules.items;

/** Answers run from 1 (not at all like me) to 5; one left out counts as the middle. */
export function traitsFrom(answers: Record<string, number>): Record<Trait, number> {
  const [min, max] = game.pet.natureRange as [number, number];
  const traits = { trust: 50, confidence: 50, kindness: 50, sociability: 50 };
  for (const item of rules.items) traits[item.trait as Trait] += item.sign * (clamp(answers[item.id] ?? 3, 1, 5) - 3) * 10;
  for (const t of Object.keys(traits) as Trait[]) traits[t] = clamp(traits[t], min, max);
  return traits;
}
