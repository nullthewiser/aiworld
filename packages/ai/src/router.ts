import { generateText } from 'ai';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { ledger, type Spend } from './ledger.ts';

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
  /** Some providers name the reply limit differently. */
  tokenField?: string;
}
export interface AiConfig {
  strategy?: 'order' | 'cheapest';
  budget?: { dailyUsd?: number; monthlyUsd?: number };  // across all providers
  timeoutMs?: number;
  providers: Provider[];
}

export interface Answer { text: string; provider: string; inputTokens: number; outputTokens: number; usd: number }

const isPrice = (value: unknown) => typeof value === 'number' && !Number.isNaN(value) && value >= 0;

export function validate(config: AiConfig): AiConfig {
  if (!Array.isArray(config.providers) || config.providers.length === 0) throw new Error('ai config: add at least one provider');
  const names = new Set<string>();
  for (const p of config.providers) {
    if (!p.name || !p.baseURL || !p.model) throw new Error('ai config: each provider needs name, baseURL and model');
    if (names.has(p.name)) throw new Error(`ai config: duplicate provider name ${p.name}`);
    names.add(p.name);
    for (const key of ['inputPerM', 'outputPerM'] as const)
      if (!isPrice(p[key])) throw new Error(`ai config: ${p.name} needs ${key} (0 if free), or budgets cannot work`);
  }
  return config;
}

// How long to skip a provider after a failure.
function cooldownMs(status: number | undefined, message: string): number {
  if (status === 401 || status === 402 || status === 403 || /quota|billing|credit/i.test(message)) return 3_600_000;
  if (status === 429) return 60_000;
  return 30_000;
}

function renamed(body: Record<string, unknown>, tokenField = 'max_tokens'): Record<string, unknown> {
  const { max_tokens: limit, ...rest } = body;
  return { ...rest, [tokenField]: limit };
}

// One call to one provider, counted against its budget.
async function complete(p: Provider, prompt: string, timeoutMs: number, books: ReturnType<typeof ledger>, apiKey: string | undefined): Promise<Omit<Answer, 'provider'>> {
  const client = createOpenAICompatible({ name: p.name, baseURL: p.baseURL, apiKey, transformRequestBody: (body) => renamed(body, p.tokenField) });
  const s = books.spend(p.name);
  s.dayCalls++;
  books.save();
  const result = await generateText({ model: client(p.model), prompt, maxOutputTokens: 500, maxRetries: 0, abortSignal: AbortSignal.timeout(timeoutMs) });
  const input = result.usage.inputTokens ?? Math.ceil(prompt.length / 4);
  const output = result.usage.outputTokens ?? Math.ceil(result.text.length / 4);
  const cost = (input * p.inputPerM + output * p.outputPerM) / 1_000_000;
  s.dayUsd += cost;
  s.monthUsd += cost;
  books.save();
  return { text: result.text, inputTokens: input, outputTokens: output, usd: cost };
}

export function createRouter(config: AiConfig, options: { usageFile?: string; now?: () => Date; key?: (name: string) => string | undefined } = {}) {
  validate(config);
  const now = options.now ?? (() => new Date());
  const { spend, save } = ledger(now, options.usageFile);
  const cooling = new Map<string, { until: number; reason: string }>();

  const over = (used: number, limit?: number) => limit !== undefined && used >= limit;
  const total = (pick: (s: Spend) => number) => config.providers.reduce((sum, p) => sum + pick(spend(p.name)), 0);

  function overBudget(p: Provider): string | undefined {
    const s = spend(p.name);
    if (over(s.dayUsd, p.dailyUsd)) return 'daily budget reached';
    if (over(s.monthUsd, p.monthlyUsd)) return 'monthly budget reached';
    if (over(s.dayCalls, p.dailyCalls)) return 'daily call limit reached';
    // The overall cap applies to paid providers, so free local models keep working.
    if (p.inputPerM + p.outputPerM === 0) return undefined;
    if (over(total((x) => x.dayUsd), config.budget?.dailyUsd)) return 'total daily budget reached';
    if (over(total((x) => x.monthUsd), config.budget?.monthlyUsd)) return 'total monthly budget reached';
    return undefined;
  }

  function blocked(p: Provider): string | undefined {
    const spent = overBudget(p);
    if (spent) return spent;
    if (p.apiKeyEnv && !process.env[p.apiKeyEnv]) return `${p.apiKeyEnv} is not set`;
    const c = cooling.get(p.name);
    return c && c.until > now().getTime() ? c.reason : undefined;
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
          const answer = await complete(p, prompt, config.timeoutMs ?? 60_000, { spend, save }, options.key?.(p.name) ?? (p.apiKeyEnv ? process.env[p.apiKeyEnv] : undefined));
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
