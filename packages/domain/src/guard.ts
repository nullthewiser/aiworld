// What a model says is untrusted. Before it is shown or passed on it loses anything a player could be led
// away by: links, addresses and markup. Screens still show it as plain text.
import rules from '../rules/guard.json' with { type: 'json' };
import { cleanText } from './input.ts';

const patterns = rules.remove.map((r) => new RegExp(r.pattern, 'g'));

export const safeReply = (text: string): string =>
  patterns.reduce((out, pattern) => out.replace(pattern, ''), cleanText(text)).replace(/[ \t]{2,}/g, ' ').trim().slice(0, rules.maxReply);
