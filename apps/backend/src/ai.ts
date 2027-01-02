// Talking with your character. The model gets text only: no tools, no account data, no keys.
import * as game from '../../../packages/domain/src/index.ts';
import { complete, hasPlatform, linkOf, providerFor, secretKey, type Provider } from './provider.ts';
import { record, siteOf } from './staff.ts';
import { friendsOf, isGuardian, load, type Call, petWrite, userId } from './store.ts';
import { add, count, gifts, history, today, used } from './usage.ts';
import { announce } from './world.ts';

export function overview(call: Call): game.AiOverview {
  const stored = linkOf(call);
  const link = stored && { provider: stored.provider, model: stored.model, inputPerM: stored.inputPerM, outputPerM: stored.outputPerM, dailyUsd: stored.dailyUsd };
  const given = gifts(call, call.userId).gifts;
  return { platform: hasPlatform(call), canLink: secretKey(call) !== undefined, platformDailyTokens: dailyTokens(call), left: game.aiLeft(dailyTokens(call), spentToday(call), given), gifts: given, link, days: history(call, game.ai.historyDays) };
}

function spentToday(call: Call): number {
  const mine = today(call, 'platform');
  return mine.inputTokens + mine.outputTokens;
}

/** Passes some of today's unused free AI to a friend. */
export function give(call: Call, req: { to?: unknown; tokens?: unknown }): void {
  const allowance = dailyTokens(call);
  if (!hasPlatform(call) || allowance <= 0) throw Error('there is no free daily AI to share here');
  const friend = userId(call, req.to);
  if (!friendsOf(call, call.userId, 0).some((f) => f.user?.userId === friend)) throw Error('you can only give to a friend');
  const mine = gifts(call, call.userId), theirs = gifts(call, friend);
  const next = game.giveAi(allowance, spentToday(call), mine.gifts, theirs.gifts, req.tokens);
  call.nk.storageWrite([mine.write(next.from), theirs.write(next.to)]);
}

const price = (value: unknown, what: string): number => {
  if (typeof value !== 'number' || Number.isNaN(value) || value < 0 || value > 10000) throw Error(`${what} must be a number from 0`);
  return value;
};

export function link(call: Call, req: Partial<game.AiLink & { key: string }>): object {
  const secret = secretKey(call);
  if (!secret) throw Error('linking is not set up on this server');
  if (!game.isProvider(req.provider)) throw Error('choose one of the listed providers');
  if (typeof req.model !== 'string' || !/^[\w./:-]{1,100}$/.test(req.model)) throw Error('a model name is required');
  if (typeof req.key !== 'string' || req.key.length < 8 || req.key.length > 300) throw Error('paste the provider’s API key');
  const value = { provider: req.provider, model: req.model, sealed: call.nk.aes256Encrypt(req.key, secret),
    inputPerM: price(req.inputPerM, 'the input price'), outputPerM: price(req.outputPerM, 'the output price'), dailyUsd: price(req.dailyUsd, 'the daily limit') };
  call.nk.storageWrite([record('ai_link', 'provider', value, call.userId)]);
  return {};
}

export function unlink({ nk, userId }: Call): object {
  nk.storageDelete([{ collection: 'ai_link', key: 'provider', userId }]);
  return {};
}

function persona(pet: game.Pet, now: number): string {
  const low = (Object.keys(pet.needs) as game.Need[]).filter((n) => pet.needs[n] < 30);
  const temper = game.temperament(pet);
  const traits = (Object.keys(temper) as game.Trait[]).map((t) => `${t} ${Math.round(temper[t])}/100`).join(', ');
  const feeling = low.length ? `You are low on ${low.join(' and ')}.` : 'You feel fine.';
  return `You are ${pet.name}, a ${game.stage(pet, now)} ${pet.species} in a friendly game. Your temperament: ${traits}. You come across as ${game.manners(pet).join(', ')}. Left to yourself you would rather ${game.leanings(pet)[0]}. ${feeling} ` +
    'Reply in character in at most two short sentences, suitable for all ages, in the language you are spoken to. You cannot do anything except talk.';
}

// A server may set its own allowance; 0 means no limit (a model on your own computer).
// Deployments pass a setting nobody made as an empty string, which keeps the usual number.
const limit = (set: string | undefined, usual: number): number => (set ? Number(set) : usual);
const dailyTokens = (call: Call): number => siteOf(call).aiLimits?.player ?? limit(call.env.AI_DAILY_TOKENS, game.ai.platformDailyTokens);

// A server that sets no limit for a player (AI_DAILY_TOKENS=0) sets none for characters or for everyone either.
function freeShare(call: Call, petId: string): void {
  const allowance = dailyTokens(call);
  if (allowance <= 0) return;
  if (game.aiLeft(allowance, spentToday(call), gifts(call, call.userId).gifts) <= 0) throw Error('today’s free AI allowance is used up');
  const shared = used(call, petId);
  const staff = siteOf(call).aiLimits;
  if (shared.character >= (staff?.character ?? limit(call.env.AI_CHARACTER_DAILY_TOKENS, game.ai.characterDailyTokens))) throw Error('they have talked enough for today');
  if (shared.total >= (staff?.everyone ?? limit(call.env.AI_TOTAL_DAILY_TOKENS, game.ai.totalDailyTokens))) throw Error('the free AI is used up for everyone today');
}

function withinBudget(call: Call, to: Provider, petId: string): void {
  const mine = today(call, to.source);
  // The one costly thing staff can switch off while everything else carries on; players' own accounts are theirs.
  if (to.source === 'platform' && siteOf(call).aiPaused) throw Error('talking is paused for now; everything else still works');
  if (to.source === 'platform') freeShare(call, petId);
  else if (to.dailyUsd > 0 && mine.usd >= to.dailyUsd) throw Error('your daily AI limit is reached');
}

const cost = (to: Provider, input: number, output: number) => (input * to.inputPerM + output * to.outputPerM) / 1e6;

// Asking the same thing of the same character again today costs nothing.
function ask(call: Call, to: Provider, petId: string, { system, message }: { system: string; message: string }): game.AiReply {
  const { nk, userId, now } = call;
  const key = nk.sha256Hash([to.source, to.model, system, message, new Date(now).toISOString().slice(0, 10)].join('\n'));
  const hit = nk.storageRead([{ collection: 'ai_cache', key, userId }])[0]?.value as { text: string; tokens: number; usd: number } | undefined;
  if (hit) {
    add(call, to.source, { cached: 1, savedTokens: hit.tokens, savedUsd: hit.usd });
    return { reply: hit.text, source: to.source, cached: true };
  }
  withinBudget(call, to, petId);
  const answer = complete(call, to, system, message);
  const text = game.withoutSecrets(game.safeReply(answer.text));
  const usd = cost(to, answer.inputTokens, answer.outputTokens);
  if (to.source === 'platform') count(call, petId, answer.inputTokens + answer.outputTokens);
  add(call, to.source, { calls: 1, inputTokens: answer.inputTokens, outputTokens: answer.outputTokens, usd });
  nk.storageWrite([record('ai_cache', key, { text, tokens: answer.inputTokens + answer.outputTokens, usd }, userId)]);
  return { reply: text, source: to.source, cached: false };
}

// Words that try to give it new orders reach the model only as a quotation of what someone said.
const asSaid = (words: string): string => (game.screen(words).flags.includes('injection') ? game.quoted(words) : words);

export function talk(call: Call, req: { petId?: unknown; message?: unknown }): game.AiReply {
  const { pet, version } = load(call, req.petId);
  if (!isGuardian(pet, call.userId)) throw Error('only a guardian can talk to them');
  const heard = typeof req.message === 'string' && req.message.length <= game.ai.maxMessage ? game.screen(req.message) : undefined;
  if (heard?.flags.includes('abuse')) throw Error('that is not a kind thing to say');
  const said = heard?.text ?? '';
  if (!said) throw Error(`say something, up to ${game.ai.maxMessage} characters`);
  game.advance(pet, call.now);
  const words = game.withoutSecrets(said);
  game.hear(pet, call.userId, words, call.now);
  call.nk.storageWrite([petWrite(pet, version)]);
  const answer = ask(call, providerFor(call), pet.id, { system: persona(pet, call.now), message: asSaid(words) });
  announce(call, pet, answer.reply);
  return answer;
}
