// How much AI each player used, per day and source, and what the cache saved.
import type * as game from '../../../packages/domain/src/index.ts';
import { record } from './staff.ts';
import { SYSTEM, type Call } from './store.ts';

const dayOf = (now: number): string => new Date(now).toISOString().slice(0, 10);

const empty = (): game.AiTotals => ({ calls: 0, cached: 0, inputTokens: 0, outputTokens: 0, usd: 0, savedTokens: 0, savedUsd: 0 });

export function today({ nk, userId, now }: Call, source: game.AiSource): game.AiTotals {
  const found = nk.storageRead([{ collection: 'ai_usage', key: dayOf(now), userId }])[0]?.value as Partial<Record<game.AiSource, game.AiTotals>> | undefined;
  return found?.[source] ?? empty();
}

export function add(call: Call, source: game.AiSource, change: Partial<game.AiTotals>): void {
  const { nk, userId, now } = call;
  const found = nk.storageRead([{ collection: 'ai_usage', key: dayOf(now), userId }])[0]?.value ?? {};
  const totals = today(call, source);
  for (const key of Object.keys(change) as (keyof game.AiTotals)[]) totals[key] += change[key] ?? 0;
  nk.storageWrite([record('ai_usage', dayOf(now), { ...found, [source]: totals }, userId)]);
}

export function history({ nk, userId }: Call, days: number): game.AiDay[] {
  const found = nk.storageList(userId, 'ai_usage', 100).objects ?? [];
  return found.map((o) => ({ ...(o.value as Omit<game.AiDay, 'day'>), day: o.key })).sort((a, b) => b.day.localeCompare(a.day)).slice(0, days);
}

/** Free AI a player has given or been given today. */
export function gifts({ nk, now }: Call, userId: string): { gifts: game.AiGifts; write: (next: game.AiGifts) => nkruntime.StorageWriteRequest } {
  const at = { collection: 'ai_gift', key: dayOf(now), userId };
  const found = nk.storageRead([at])[0];
  // Written against what was read, so two gifts at once cannot spend the same tokens.
  const write = (next: game.AiGifts) => ({ ...at, value: next, version: found?.version ?? '*', permissionRead: 0 as const, permissionWrite: 0 as const });
  return { gifts: (found?.value as game.AiGifts | undefined) ?? { given: 0, received: 0 }, write };
}

// The platform's free AI is also limited for each character, whoever talks to them, and for everyone together.
const shares = (petId: string) => [{ collection: 'ai_pet_usage', key: petId, userId: SYSTEM }, { collection: 'ai_total', key: 'all', userId: SYSTEM }];

/** Tokens used today against one of those limits. */
function spent(value: unknown, day: string): number {
  const kept = value as { day?: string; tokens?: number } | undefined;
  return kept?.day === day ? Number(kept.tokens) : 0;
}

export function used({ nk, now }: Call, petId: string): { character: number; total: number } {
  // One at a time: a read of nothing returns nothing, so several together cannot be told apart.
  const [character, total] = shares(petId).map((share) => spent(nk.storageRead([share])[0]?.value, dayOf(now))) as [number, number];
  return { character, total };
}

export function count(call: Call, petId: string, tokens: number): void {
  const before = used(call, petId), day = dayOf(call.now);
  const [character, total] = shares(petId) as [nkruntime.StorageReadRequest, nkruntime.StorageReadRequest];
  call.nk.storageWrite([
    { ...character, value: { day, tokens: before.character + tokens }, permissionRead: 0, permissionWrite: 0 },
    { ...total, value: { day, tokens: before.total + tokens }, permissionRead: 0, permissionWrite: 0 },
  ]);
}
