import { ACTIONS, rulesBrain, type ActionName, type Profile, type State } from '../../core/src/world.ts';
import type { Router } from './router.ts';

// The last word of the reply that is one of the choices, ignoring any reasoning the model shows.
export function pickWord<T extends string>(text: string, choices: readonly T[]): T | undefined {
  const words: string[] = text.replace(/<think>[\s\S]*?<\/think>/g, '').toLowerCase().match(/[a-z]+/g) ?? [];
  return words.findLast((w): w is T => choices.includes(w as T));
}

// The model picks the action; rules take over if it cannot, or if a need is low.
export async function decide(router: Router | null, state: State, profile: Profile): Promise<{ action: ActionName; by: string }> {
  const rules = { action: rulesBrain(state, profile), by: 'rules' };
  if (!router || Math.min(...Object.values(state.needs)) < 20) return rules;
  const names = Object.keys(ACTIONS) as ActionName[];
  const reply = await router.ask(
    `You are ${profile.name}, a ${profile.species}. Needs from 0 to 100: ${JSON.stringify(state.needs)}. ` +
    `You recently: ${state.journal.slice(-3).join(' ') || 'just woke up'} ` +
    `Reply with exactly one word, your next action: ${names.join(', ')}.`,
  );
  if (!reply) return rules;
  const action = pickWord(reply.text, names);
  return action ? { action, by: reply.provider } : rules;
}
