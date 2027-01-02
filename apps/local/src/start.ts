// Starts the whole game on this computer: saved data, rules, local AI and the front door.
import { setTimeout as sleep } from 'node:timers/promises';
import { randomBytes } from 'node:crypto';
import { copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { backups, SAVE_VERSION } from './backup.ts';
import { accompany } from './companion.ts';
import { diagnostics } from './diagnostics.ts';
import { createGame } from './game.ts';
import { googleToken } from './google.ts';
import { send as request, type Send } from './http.ts';
import { memories } from './memories.ts';
import { modelChoice } from './model.ts';
import { problems } from './problems.ts';
import { LocalNakama, type Snapshot } from './nk.ts';
import { saved } from './save.ts';
import { surroundings } from './surroundings.ts';
import { telemetry } from './telemetry.ts';
import { noVault, type Vault } from './vault.ts';
import { frontDoor } from './web.ts';

// Fixed, so the window keeps its own settings from one start to the next.
const PORT = 47615;

export interface Options { data: string; web: string; env: Partial<Record<string, string>>; port?: number; send?: Send; fetch?: typeof fetch; vault?: Vault; google?: () => Promise<string>; version?: string; logFile?: string; log?: (line: string) => void }

const clock = { now: Date.now, sleep: (ms: number) => sleep(ms, undefined, { ref: false }) };

// A save that cannot be read is copied aside before anything else can happen to it.
function restore(nk: LocalNakama, path: string) {
  const file = saved<Snapshot & { version?: number }>(path);
  try {
    const before = file.load();
    if (before && (before.version ?? SAVE_VERSION) > SAVE_VERSION) throw new Error('this game was saved by a newer version of the app');
    if (before) nk.restore(before);
  } catch (error) {
    copyFileSync(path, path + '.kept');
    throw error;
  }
  return file;
}

export async function startLocal({ data, web, env, port = PORT, send = request, fetch: get = fetch, vault = noVault, google = googleToken, version = '', logFile = '', log = console.error }: Options) {
  // Only talking makes a request, and it is sent separately below.
  const nk = new LocalNakama(() => ({ code: 503, body: '' }));
  const file = restore(nk, join(data, 'game.json'));
  // A patient timeout: a model on your own computer may be slow to load.
  const settings: Record<string, string> = { AI_TIMEOUT_MS: '120000' };
  const trouble = problems(log);
  const model = await modelChoice({ file: join(data, 'ai.json'), env, game: settings, fetch: get, vault, google, failed: trouble.note });
  const game = createGame(nk, settings);
  const keep = () => { file.save({ ...nk.snapshot(), version: SAVE_VERSION }); };

  const memory = memories(data);
  // Memories are files beside the game, so a copy of your data has to gather them in.
  const withMemories = (copy: string) => {
    const data = JSON.parse(copy) as { pets: { id: string }[] };
    return JSON.stringify({ ...data, memories: Object.fromEntries(data.pets.map(({ id }) => [id, memory.of(id).load()])) });
  };
  const call = async (name: string, input: object) => {
    const raw = name === 'pet_talk' ? await game.ask(name, input, send).catch((error: unknown) => {
      trouble.note(`talking failed: ${(error as Error).message}`);
      throw error;
    }) : game.call(name, input);
    const answer = name === 'account_export' ? withMemories(raw) : raw;
    keep();
    if (name === 'account_delete') memory.forget();
    return answer;
  };
  const around = surroundings();
  const token = randomBytes(32).toString('hex');
  const numbers = telemetry(data, env.OTEL_EXPORTER_OTLP_ENDPOINT, get);
  const report = async () => diagnostics({ version, logFile, ai: await model.status(), problems: trouble.recent(), performance: numbers.where() });
  const app = await frontDoor({ root: web, token, call, model, memory, around, report, measured: numbers.take, copies: backups(data, nk, memory, keep) });
  // Another copy may hold the port; any free one still works, with fresh window settings.
  const url = await app.listen({ host: '127.0.0.1', port }).catch(() => app.listen({ host: '127.0.0.1', port: 0 }));

  let stopped = false;
  void accompany({ game, clock, saved: keep, think: (text) => model.ask(text), memory: (petId) => memory.of(petId), weather: around.weather }, () => stopped);

  return { url: url + '/', token, offline: model.offline(), stop: async () => { stopped = true; keep(); await app.close(); } };
}
