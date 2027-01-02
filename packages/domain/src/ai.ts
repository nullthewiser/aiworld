// What is true of AI use everywhere: which providers a player may link, limits, and what is never sent to a model.
import rules from '../rules/ai.json' with { type: 'json' };
import list from '../rules/providers.json' with { type: 'json' };
import { RuleError } from './pet.ts';

/** local and agent run on the player's computer; platform addresses have {parts} the player fills in. */
export interface CatalogueEntry { name: string; kind: string; url: string; auth?: string; tokenField?: string }
export const catalogue: Record<string, CatalogueEntry> = list;

// A shared server only calls fixed public addresses, so a player can never point it somewhere else.
// Built with forEach: the game server's runtime is older than Object.fromEntries.
const providers: Record<string, string> = {};
Object.keys(catalogue).forEach((id) => {
  const entry = catalogue[id];
  if (entry?.kind === 'cloud') providers[id] = entry.url;
});

export const ai = { ...rules, providers };
export const isProvider = (name: unknown): name is string => typeof name === 'string' && Object.keys(providers).includes(name);

/** The parts of an address the player fills in, such as a region. */
export const addressParts = (url: string): string[] => url.split('{').slice(1).map((part) => String(part.split('}')[0]));

/** What the model settings on your own computer show. The key itself is never sent back. */
export interface AiStatus {
  provider: string; url: string; fields: Record<string, string>; model: string; models: string[]; running: boolean;
  hasKey: boolean; keyKept: boolean; dailyRequests: number;
}
/** Who a daily limit on the platform's AI is counted for. */
export const AI_LIMITS = ['player', 'character', 'everyone'] as const;
/** Daily tokens by who they are counted for. */
export type AiLimits = Partial<Record<(typeof AI_LIMITS)[number], number>>;

/** Free AI passed between friends today. */
export interface AiGifts { given: number; received: number; /** Earned today by helping. */ earned?: number }

/** What is left of a player's free AI today. */
export const aiLeft = (allowance: number, used: number, gifts: AiGifts): number => Math.max(0, allowance + gifts.received + (gifts.earned ?? 0) - gifts.given - used);

/** Adds what was earned today, or takes it back; what was earned on an earlier day is already gone. */
export const earnAi = (gifts: AiGifts, tokens: number): AiGifts => ({ ...gifts, earned: Math.max(0, (gifts.earned ?? 0) + tokens) });

/** Both players' gifts after one passes tokens on. A friend can at most double their day, so spare accounts cannot pile it up. */
export function giveAi(allowance: number, used: number, from: AiGifts, to: AiGifts, tokens: unknown): { from: AiGifts; to: AiGifts } {
  const left = aiLeft(allowance, used, from);
  const room = Math.max(0, allowance - to.received);
  if (typeof tokens !== 'number' || Math.floor(tokens) !== tokens || tokens < 1) throw new RuleError('give a whole number of tokens');
  if (tokens > left) throw new RuleError(`you have ${left} tokens left to give today`);
  if (tokens > room) throw new RuleError(`they can only be given ${room} more today`);
  return { from: { ...from, given: from.given + tokens }, to: { ...to, received: to.received + tokens } };
}

/** What the player picked. An empty key keeps the one already stored for the same address. */
export interface AiChoice {
  provider: string; url?: string; fields?: Record<string, string>; model: string; key?: string; dailyRequests?: number; acceptAgent?: boolean;
}

// Keys and tokens that look like ours or a common provider's. A model is never given one.
// Word by word with test(), not replace(): regular expression replacement fails inside the game server's runtime.
export function withoutSecrets(text: string): string {
  const secret = /\b(?:aw_|aws_|sk-|gsk_|ghp_|xox[abp]-|eyJ)[A-Za-z0-9_.-]{8,}/;
  return text.split(' ').map((word) => (secret.test(word) ? '[removed]' : word)).join(' ');
}
