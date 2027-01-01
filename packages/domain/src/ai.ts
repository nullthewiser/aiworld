// What is true of AI use everywhere: which providers a player may link, limits, and what is never sent to a model.
import ai from '../rules/ai.json' with { type: 'json' };

export { ai };
export type ProviderName = keyof typeof ai.providers;
export const isProvider = (name: unknown): name is ProviderName => typeof name === 'string' && Object.keys(ai.providers).includes(name);

// Keys and tokens that look like ours or a common provider's. A model is never given one.
// Word by word with test(), not replace(): regular expression replacement fails inside the game server's runtime.
export function withoutSecrets(text: string): string {
  const secret = /\b(?:aw_|aws_|sk-|gsk_|ghp_|xox[abp]-|eyJ)[A-Za-z0-9_.-]{8,}/;
  return text.split(' ').map((word) => (secret.test(word) ? '[removed]' : word)).join(' ');
}
