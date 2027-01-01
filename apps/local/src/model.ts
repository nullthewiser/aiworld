// Which model thinks and talks, changeable while the game runs, and remembered.
import { createRouter } from '../../../packages/ai/src/router.ts';
import { installed, localAi, type AiStatus } from './ai.ts';
import { saved } from './save.ts';

export interface Settings { file: string; env: Partial<Record<string, string>>; game: Record<string, string>; fetch: typeof fetch }

export async function modelChoice({ file, env, game, fetch: send }: Settings) {
  const kept = saved<{ model: string }>(file);
  const { url, model } = await localAi(env, kept.load()?.model, send);
  const route = (name: string) => createRouter({ providers: [{ name: 'local', baseURL: url, model: name, inputPerM: 0, outputPerM: 0 }], timeoutMs: 120_000 });
  let router = route(model);
  Object.assign(game, { AI_URL: url, AI_MODEL: model });

  return {
    ask: (prompt: string) => router.ask(prompt),
    async status(): Promise<AiStatus> {
      const models = await installed(url, send);
      return { model: String(game.AI_MODEL), models: models ?? [], running: models !== undefined };
    },
    async choose(name: unknown): Promise<void> {
      const models = await installed(url, send) ?? [];
      if (typeof name !== 'string' || !models.includes(name)) throw new Error('that model is not installed');
      game.AI_MODEL = name;
      router = route(name);
      kept.save({ model: name });
    },
  };
}
export type ModelChoice = Awaited<ReturnType<typeof modelChoice>>;
