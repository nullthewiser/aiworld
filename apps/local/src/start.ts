// Starts the whole game on this computer: saved data, rules, local AI and the front door.
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { accompany } from './companion.ts';
import { createGame } from './game.ts';
import { http } from './http.ts';
import { memories } from './memories.ts';
import { modelChoice } from './model.ts';
import { LocalNakama, type Http, type Snapshot } from './nk.ts';
import { saved } from './save.ts';
import { surroundings } from './surroundings.ts';
import { frontDoor } from './web.ts';

// Fixed, so the window keeps its own settings from one start to the next.
export const PORT = 47615;

export interface Options { data: string; web: string; env: Partial<Record<string, string>>; port?: number; send?: Http; fetch?: typeof fetch }

const clock = { now: Date.now, sleep: (ms: number) => new Promise<void>((done) => { setTimeout(done, ms).unref(); }) };

export async function startLocal({ data, web, env, port = PORT, send = http, fetch: get = fetch }: Options) {
  const nk = new LocalNakama(send);
  const file = saved<Snapshot>(join(data, 'game.json'));
  const before = file.load();
  if (before) nk.restore(before);
  // No daily cap and a patient timeout: the model is the player's own, and may be slow to load.
  const settings: Record<string, string> = { AI_DAILY_TOKENS: '0', AI_TIMEOUT_MS: '120000' };
  const model = await modelChoice({ file: join(data, 'ai.json'), env, game: settings, fetch: get });
  const game = createGame(nk, settings);
  const keep = () => { file.save(nk.snapshot()); };

  const memory = memories(data);
  const call = (name: string, input: object) => {
    const answer = game.call(name, input);
    keep();
    if (name === 'account_delete') memory.forget();
    return answer;
  };
  const around = surroundings();
  const token = randomBytes(32).toString('hex');
  const app = await frontDoor({ root: web, token, call, model, memory, around });
  // Another copy may hold the port; any free one still works, with fresh window settings.
  const url = await app.listen({ host: '127.0.0.1', port }).catch(() => app.listen({ host: '127.0.0.1', port: 0 }));

  let stopped = false;
  void accompany({ game, clock, saved: keep, think: (text) => model.ask(text), memory: (petId) => memory.of(petId), weather: around.weather }, () => stopped);

  return { url: url + '/', token, stop: async () => { stopped = true; keep(); await app.close(); } };
}
