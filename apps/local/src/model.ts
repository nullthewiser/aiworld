// Which provider and model think and talk: changeable while the game runs, and remembered.
import { createRouter } from '../../../packages/ai/src/router.ts';
import { catalogue, onThisComputer, type AiChoice, type AiStatus } from '../../../packages/domain/src/index.ts';
import { address } from './address.ts';
import { installed, preferred } from './ai.ts';
import { saved } from './save.ts';
import type { Vault } from './vault.ts';

export interface Settings {
  file: string; env: Partial<Record<string, string>>; game: Record<string, string>; fetch: typeof fetch; vault: Vault;
  /** A short-lived token from your Google sign-in, for Vertex AI. */
  google: () => Promise<string>;
  /** Told why when the model does not answer. */
  failed?: (why: string) => void;
}
interface Kept { provider: string; url: string; fields: Record<string, string>; model: string; dailyRequests: number; sealed?: string; offline?: boolean }

const NEEDS_INTERNET = 'that provider needs the internet: turn off Work offline first';

// What a provider that bills you, or an agent that can act for you, is limited to until you say otherwise.
const DAILY_REQUESTS = 200;
const DAILY_TALK_TOKENS = '50000';

const costs = (provider: string) => !['local', 'custom'].includes(String(catalogue[provider]?.kind));

async function first({ env, fetch: send }: Settings): Promise<Kept> {
  const provider = env.AIWORLD_AI_URL ? 'custom' : 'ollama';
  const url = address(provider, {}, env.AIWORLD_AI_URL);
  const model = env.AIWORLD_AI_MODEL ?? preferred(await installed(url, env.AIWORLD_AI_KEY, send) ?? []);
  return { provider, url, fields: {}, model, dailyRequests: DAILY_REQUESTS };
}

function refusal(provider: string, model: string, dailyRequests: number, accepted: boolean): string | undefined {
  if (!model || model.length > 200) return 'enter a model name';
  if (catalogue[provider]?.kind === 'agent' && !accepted) return 'agents can act on this computer: confirm that you accept this';
  if (!Number.isInteger(dailyRequests) || dailyRequests < 0) return 'the daily limit must be a whole number';
  return undefined;
}

/** What the player asked for, refused with a sentence they can act on. */
function checked(wanted: Partial<AiChoice>, now: Kept): Kept {
  const { provider = '', fields = {}, dailyRequests = now.dailyRequests } = wanted;
  const url = address(provider, fields, wanted.url);
  const model = (wanted.model ?? '').trim();
  const refused = refusal(provider, model, dailyRequests, wanted.acceptAgent === true);
  if (refused) throw new Error(refused);
  return { provider, url, fields, model, dailyRequests };
}

function gaveUp(router: ReturnType<typeof createRouter>, { failed }: Settings): null {
  failed?.(`the AI model did not answer: ${String(router.status()[0]?.blockedBy)}`);
  return null;
}

export async function modelChoice(settings: Settings) {
  const { file, env, game, fetch: send, vault } = settings;
  const store = saved<Partial<Kept>>(file);
  const old = store.load();
  // Files from earlier versions hold only the model.
  let kept: Kept = old?.provider ? old as Kept : { ...await first(settings), ...old };
  let key = env.AIWORLD_AI_KEY ?? (kept.sealed ? await vault.open(kept.sealed) : undefined) ?? '';
  let router: ReturnType<typeof createRouter>;
  const blocked = () => kept.offline === true && !onThisComputer(kept.url);

  function apply(): void {
    const { provider, url, model, dailyRequests } = kept;
    const limit = costs(provider) ? { dailyCalls: dailyRequests } : {};
    router = createRouter({ providers: [{ name: provider, baseURL: url, model, inputPerM: 0, outputPerM: 0, tokenField: catalogue[provider]?.tokenField, ...limit }], timeoutMs: 120_000 },
      { usageFile: file.replace('.json', '-usage.json'), key: () => key || undefined });
    Object.assign(game, { AI_URL: blocked() ? '' : url, AI_MODEL: model, AI_API_KEY: key, AI_TOKEN_FIELD: catalogue[provider]?.tokenField ?? 'max_tokens', AI_DAILY_TOKENS: costs(provider) ? DAILY_TALK_TOKENS : '0' });
  }
  apply();

  /** Call before using the model: Google tokens only last an hour. */
  async function ready(): Promise<void> {
    if (catalogue[kept.provider]?.auth !== 'google') return;
    try {
      key = await settings.google();
    } catch {
      // Not signed in to Google: the call that follows says the provider refused.
      key = '';
    }
    game.AI_API_KEY = key;
  }

  async function ask(prompt: string) {
    if (blocked()) return null;
    await ready();
    return router.ask(prompt).then((answer) => answer ?? gaveUp(router, settings));
  }

  async function choose(wanted: Partial<AiChoice>): Promise<void> {
    const next = { ...checked(wanted, kept), offline: kept.offline };
    if (next.offline && !onThisComputer(next.url)) throw new Error(NEEDS_INTERNET);
    // A key belongs to the address it was typed for.
    const same = next.url === kept.url;
    const typed = wanted.key?.trim();
    key = [typed, same ? key : ''].find(Boolean) ?? '';
    const before = same ? kept.sealed : undefined;
    kept = { ...next, sealed: typed ? await vault.seal(typed) : before };
    store.save(kept);
    apply();
  }

  /** Remembered, so it already holds when the app next starts. */
  function setOffline(offline: boolean): void {
    kept = { ...kept, offline };
    store.save(kept);
    apply();
  }

  async function status(): Promise<AiStatus> {
    if (!blocked()) await ready();
    const models = blocked() ? undefined : await installed(kept.url, key, send);
    const { provider, url, fields, model, dailyRequests, sealed } = kept;
    return { provider, url, fields, model, dailyRequests, models: models ?? [], running: models !== undefined, hasKey: key !== '', keyKept: sealed !== undefined };
  }

  /** One real question, so that a wrong key or name shows up now. */
  async function test(): Promise<{ ok: boolean; reply: string }> {
    apply();
    if (blocked()) return { ok: false, reply: NEEDS_INTERNET };
    const answer = await ask('Reply with one word: hello');
    return answer ? { ok: true, reply: answer.text.slice(0, 100) } : { ok: false, reply: String(router.status()[0]?.blockedBy) };
  }

  return { ask, ready, choose, status, test, setOffline, offline: () => kept.offline === true };
}
export type ModelChoice = Awaited<ReturnType<typeof modelChoice>>;
