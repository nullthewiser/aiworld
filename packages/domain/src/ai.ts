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

// Text from a person or a model, made safe to show: no control or direction-override characters (which can
// disguise what is on screen), no keys, and no longer than asked for.
export function cleanText(text: string, max: number): string {
  const hidden = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/;
  return withoutSecrets(text.split('').filter((c) => !hidden.test(c)).join('').trim()).slice(0, max);
}
