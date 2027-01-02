// What a model says is untrusted. Before it is shown or passed on it loses anything a player could be led
// away by: links, addresses and markup. Screens still show it as plain text.
import { cleanText } from './input.ts';
import { guard } from './patterns.ts';

export const safeReply = (text: string): string =>
  guard.remove.reduce((out, pattern) => out.replace(pattern, ''), cleanText(text)).replace(/[ \t]{2,}/g, ' ').trim().slice(0, guard.maxReply);
