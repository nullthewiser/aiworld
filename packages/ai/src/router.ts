import { generateText } from 'ai';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export interface Provider {
  name: string;
  baseURL: string;
  model: string;
  apiKeyEnv?: string;   // name of the environment variable, never the key itself
  inputPerM: number;    // USD per million tokens, 0 for local models
  outputPerM: number;
  dailyUsd?: number;
  monthlyUsd?: number;
  dailyCalls?: number;
}
export interface AiConfig {
  strategy?: 'order' | 'cheapest';
  budget?: { dailyUsd?: number; monthlyUsd?: number };  // across all providers
  timeoutMs?: number;
  providers: Provider[];
}
interface Spend { day: string; month: string; dayUsd: number; monthUsd: number; dayCalls: number }

export interface Answer { text: string; provider: string; inputTokens: number; outputTokens: number; usd: number }

export function validate(config: AiConfig): AiConfig {
  if (!config.providers?.length) throw new Error('ai config: add at least one provider');
  const names = new Set<string>();
  for (const p of config.providers) {
    if (!p.name || !p.baseURL || !p.model) throw new Error('ai config: each provider needs name, baseURL and model');
    if (names.has(p.name)) throw new Error(`ai config: duplicate provider name ${p.name}`);
    names.add(p.name);
    for (const key of ['inputPerM', 'outputPerM'] as const)
      if (!(p[key] >= 0)) throw new Error(`ai config: ${p.name} needs ${key} (0 if free), or budgets cannot work`);
  }
  return config;
}

// How long to skip a provider after a failure.
function cooldownMs(status: number | undefined, message: string): number {
  if (status === 401 || status === 402 || status === 403 || /quota|billing|credit/i.test(message)) return 3_600_000;
  if (status === 429) return 60_000;
  return 30_000;
}

export function createRouter(config: AiConfig, options: { usageFile?: string; now?: () => Date } = {}) {
  validate(config);
  const now = options.now ?? (() => new Date());
  let usage: Record<string, Spend> = {};
  try {
    if (options.usageFile) usage = JSON.parse(readFileSync(options.usageFile, 'utf8'));
  } catch (error) {
    // A missing file is a fresh start. A damaged one must not silently reset the budgets.
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const cooling = new Map<string, { until: number; reason: string }>();

  function spend(name: string): Spend {
    const day = now().toISOString().slice(0, 10);
    const month = day.slice(0, 7);
    const s = (usage[name] ??= { day, month, dayUsd: 0, monthUsd: 0, dayCalls: 0 });
    if (s.day !== day) Object.assign(s, { day, dayUsd: 0, dayCalls: 0 });
    if (s.month !== month) Object.assign(s, { month, monthUsd: 0 });
    return s;
  }
  function save() {
    if (!options.usageFile) return;
    mkdirSync(dirname(options.usageFile), { recursive: true });
    writeFileSync(options.usageFile + '.tmp', JSON.stringify(usage, null, 2));
    renameSync(options.usageFile + '.tmp', options.usageFile);
  }
  const over = (used: number, limit?: number) => limit !== undefined && used >= limit;

  function blocked(p: Provider): string | undefined {
    const s = spend(p.name);
    if (over(s.dayUsd, p.dailyUsd)) return 'daily budget reached';
    if (over(s.monthUsd, p.monthlyUsd)) return 'monthly budget reached';
    if (over(s.dayCalls, p.dailyCalls)) return 'daily call limit reached';
    // The overall cap applies to paid providers, so free local models keep working.
    if (p.inputPerM + p.outputPerM > 0) {
      const all = config.providers.map((x) => spend(x.name));
      if (over(all.reduce((t, x) => t + x.dayUsd, 0), config.budget?.dailyUsd)) return 'total daily budget reached';
      if (over(all.reduce((t, x) => t + x.monthUsd, 0), config.budget?.monthlyUsd)) return 'total monthly budget reached';
    }
    if (p.apiKeyEnv && !process.env[p.apiKeyEnv]) return `${p.apiKeyEnv} is not set`;
    const c = cooling.get(p.name);
    if (c && c.until > now().getTime()) return c.reason;
  }

  async function call(p: Provider, prompt: string): Promise<Omit<Answer, 'provider'>> {
    const client = createOpenAICompatible({ name: p.name, baseURL: p.baseURL, apiKey: p.apiKeyEnv ? process.env[p.apiKeyEnv] : undefined });
    const s = spend(p.name);
    s.dayCalls++;
    save();
    const result = await generateText({
      model: client(p.model), prompt, maxOutputTokens: 500, maxRetries: 0,
      abortSignal: AbortSignal.timeout(config.timeoutMs ?? 60_000),
    });
    const input = result.usage.inputTokens ?? Math.ceil(prompt.length / 4);
    const output = result.usage.outputTokens ?? Math.ceil(result.text.length / 4);
    const cost = (input * p.inputPerM + output * p.outputPerM) / 1_000_000;
    s.dayUsd += cost;
    s.monthUsd += cost;
    save();
    return { text: result.text, inputTokens: input, outputTokens: output, usd: cost };
  }

  function order(): Provider[] {
    const list = [...config.providers];
    if (config.strategy === 'cheapest') list.sort((a, b) => a.inputPerM + a.outputPerM - (b.inputPerM + b.outputPerM));
    return list;
  }

  return {
    // Tries each usable provider in turn. Returns null when none can answer.
    async ask(prompt: string): Promise<Answer | null> {
      for (const p of order()) {
        if (blocked(p)) continue;
        try {
          const answer = await call(p, prompt);
          cooling.delete(p.name);
          return { ...answer, provider: p.name };
        } catch (error) {
          const { statusCode, message = '' } = error as { statusCode?: number; message?: string };
          cooling.set(p.name, { until: now().getTime() + cooldownMs(statusCode, message), reason: `failed (${statusCode ?? 'no response'})` });
        }
      }
      return null;
    },
    // Safe to show: no keys, URLs or provider error text.
    status: () => config.providers.map((p) => {
      const blockedBy = blocked(p) ?? null;
      const { dayUsd, monthUsd, dayCalls } = spend(p.name);
      return { name: p.name, model: p.model, blockedBy, dayUsd, monthUsd, dayCalls };
    }),
  };
}
export type Router = ReturnType<typeof createRouter>;
