// How much AI each player used, per day and source, and what the cache saved.
import type * as game from '../../../packages/domain/src/index.ts';
import { record } from './staff.ts';
import type { Call } from './store.ts';

export const dayOf = (now: number): string => new Date(now).toISOString().slice(0, 10);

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
