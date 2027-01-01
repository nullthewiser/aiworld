// Where a player's AI call goes, and the call itself. Addresses come from the server or a fixed list, never a player.
import * as game from '../../../packages/domain/src/index.ts';
import type { Call } from './store.ts';

export interface Provider { source: game.AiSource; url: string; model: string; key: string; inputPerM: number; outputPerM: number; dailyUsd: number; tokenField?: string | undefined }
export interface Answer { text: string; inputTokens: number; outputTokens: number }

export const secretKey = (call: Call): string | undefined => {
  const secret = call.env.AI_KEY_SECRET;
  return secret && secret.length >= 32 ? secret.slice(0, 32) : undefined;
};

export const linkOf = ({ nk, userId }: Call): (game.AiLink & { sealed: string }) | undefined =>
  nk.storageRead([{ collection: 'ai_link', key: 'provider', userId }])[0]?.value as (game.AiLink & { sealed: string }) | undefined;

const platform = ({ env }: Call): Provider | undefined =>
  env.AI_URL && env.AI_MODEL
    ? { source: 'platform', url: env.AI_URL, model: env.AI_MODEL, key: env.AI_API_KEY ?? '', inputPerM: Number(env.AI_INPUT_PER_M) || 0, outputPerM: Number(env.AI_OUTPUT_PER_M) || 0, dailyUsd: 0, tokenField: env.AI_TOKEN_FIELD }
    : undefined;

/** The player's own provider when linked, otherwise the platform's. */
export function providerFor(call: Call): Provider {
  const link = linkOf(call);
  const secret = secretKey(call);
  if (link && secret && game.isProvider(link.provider))
    return { source: 'own', url: String(game.ai.providers[link.provider]), tokenField: game.catalogue[link.provider]?.tokenField, model: link.model, key: call.nk.aes256Decrypt(link.sealed, secret), inputPerM: link.inputPerM, outputPerM: link.outputPerM, dailyUsd: link.dailyUsd };
  const ours = platform(call);
  if (!ours) throw Error('no AI is set up; link your own in Settings');
  return ours;
}

export const hasPlatform = (call: Call): boolean => platform(call) !== undefined;

interface Completion { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } }

export function complete({ nk, env }: Call, to: Provider, system: string, message: string): Answer {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (to.key) headers.Authorization = 'Bearer ' + to.key;
  // Some providers name the reply limit differently.
  const body = JSON.stringify({ model: to.model, [to.tokenField ?? 'max_tokens']: game.ai.maxReplyTokens, messages: [{ role: 'system', content: system }, { role: 'user', content: message }] });
  const res = nk.httpRequest((to.url.endsWith('/') ? to.url.slice(0, -1) : to.url) + '/chat/completions', 'post', headers, body, Number(env.AI_TIMEOUT_MS ?? game.ai.timeoutMs));
  if (res.code === 503) throw Error('the AI model is not answering; is it running?');
  // The provider's own error text is not passed on: it can repeat account details.
  if (res.code !== 200) throw Error(`the AI provider refused the request (${res.code})`);
  return read(res.body, system.length + message.length);
}

function read(body: string, sent: number): Answer {
  const out = JSON.parse(body) as Completion;
  const text = out.choices?.[0]?.message?.content?.trim().slice(0, 500);
  if (!text) throw Error('the AI provider sent no reply');
  // Roughly four characters a token, for providers that do not report use.
  return { text, inputTokens: out.usage?.prompt_tokens ?? Math.ceil(sent / 4), outputTokens: out.usage?.completion_tokens ?? Math.ceil(text.length / 4) };
}
