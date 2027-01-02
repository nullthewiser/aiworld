// What is true of AI use everywhere: which providers a player may link, limits, and what is never sent to a model.
import rules from '../rules/ai.json' with { type: 'json' };
import list from '../rules/providers.json' with { type: 'json' };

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
