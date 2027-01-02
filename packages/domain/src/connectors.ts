// Posting news to a chat a player owns. Only the two services' own webhook addresses are accepted, so the
// server can never be pointed at anything else.
import rules from '../rules/connectors.json' with { type: 'json' };
import { RuleError, type Happening } from './pet.ts';

export type Chat = keyof typeof rules.chats;

export function chatAddress(url: unknown): { chat: Chat; url: string } {
  const chat = (Object.keys(rules.chats) as Chat[]).find((c) => typeof url === 'string' && url.startsWith(rules.chats[c].prefix));
  if (!chat || !/^[A-Za-z0-9/_-]{10,200}$/.test((url as string).slice(rules.chats[chat].prefix.length))) throw new RuleError('paste a Discord or Slack webhook address');
  return { chat, url: url as string };
}

const said: Record<Happening['type'], string> = { born: 'was born', befriended: 'befriended a', young: 'now has young:', went: 'went to the', met: 'met a', helped: 'helped build' };

/** No mentions and no markup: a name can never ping a whole server. */
export function chatMessage(chat: Chat, name: string, news: Happening): object {
  const text = `${name} ${said[news.type]} ${news.type === 'born' ? '' : news.about}`.replace(/[<>@&]/g, '').trim().slice(0, rules.longest);
  return { [rules.chats[chat].field]: text, ...(chat === 'discord' ? { allowed_mentions: { parse: [] } } : {}) };
}
