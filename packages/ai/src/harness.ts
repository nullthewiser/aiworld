// What decides a character's next action. The built-in one asks a model for a word; your own can be any program
// that answers over HTTP. A harness only names an action: the server still decides what happens.
import type { Doing } from '../../domain/src/mind.ts';
import type { Memory } from './memory.ts';
import type { Observation } from './mind.ts';
import type { Answer } from './router.ts';

/** The contract: what you see, what you may do, what you remember and what you may still spend. */
export interface View {
  see: Observation;
  may: readonly Doing[];
  remember: string[];
  /** Thoughts left this hour, this one included. */
  spend: { thoughtsLeft: number };
}
export interface Harness { choose: (view: View, memories: readonly Memory[]) => Promise<Answer | null> }

export interface Remote { url: string; fetch?: typeof fetch; waitMs?: number }

const count = (value: unknown): number => (typeof value === 'number' && value > 0 ? Math.round(value) : 0);

/** Your own harness: the view is posted as JSON and it answers `{"doing": "eat"}`, with token counts if it used any. */
export function remoteHarness({ url, fetch: send = fetch, waitMs = 120_000 }: Remote): Harness {
  if (!['http:', 'https:'].includes(new URL(url).protocol)) throw new Error('a harness address starts with http or https');
  return {
    async choose(view) {
      try {
        const res = await send(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(view), signal: AbortSignal.timeout(waitMs), redirect: 'error' });
        if (!res.ok) return null;
        const said = (await res.json()) as { doing?: unknown; inputTokens?: unknown; outputTokens?: unknown };
        return { text: String(said.doing), provider: 'harness', inputTokens: count(said.inputTokens), outputTokens: count(said.outputTokens), usd: 0 };
      } catch {
        // No answer is not a stop: habit takes the turn.
        return null;
      }
    },
  };
}
