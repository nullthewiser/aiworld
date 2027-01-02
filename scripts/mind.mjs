// Runs a character's mind.
//   node scripts/mind.mjs sim    [--hours 24] [--latency 3] [--tokens 200]   pretend model, no network
//   node scripts/mind.mjs bench  [--hours 24] [--harness url]                your model or your harness, virtual actions
//   node scripts/mind.mjs live  [--harness url] [--archive]                  your character on a server, with an API key
//   node scripts/mind.mjs work  [--paid]                                     one market job, with an API key
//   node scripts/mind.mjs draw  [--of "a pond"]                              one picture, with an API key
// live reads AIWORLD_URL, AIWORLD_KEY_ID and AIWORLD_KEY_SECRET from the environment.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import writeFileAtomic from 'write-file-atomic';
import { repoRoot, routerFromEnv } from '../packages/ai/src/config.ts';
import { drawOnce } from '../packages/ai/src/draw.ts';
import { remoteHarness } from '../packages/ai/src/harness.ts';
import { workOnce } from '../packages/ai/src/worker.ts';
import { createMind } from '../packages/ai/src/mind.ts';
import { simulate } from '../packages/ai/src/simulate.ts';
import { keySession, serverWorld } from '../packages/ai/src/worlds.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { hours: { type: 'string', default: '24' }, latency: { type: 'string', default: '3' }, tokens: { type: 'string', default: '200' }, thoughts: { type: 'string' }, memory: { type: 'string' }, paid: { type: 'boolean' }, of: { type: 'string' }, harness: { type: 'string' }, archive: { type: 'boolean' } },
});
const mode = positionals[0] ?? 'sim';
const limits = {
  maxThoughtsPerHour: values.thoughts === undefined ? undefined : Number(values.thoughts),
  memoryBytes: values.memory === undefined ? undefined : Number(values.memory),
};
function router() {
  const found = routerFromEnv();
  if (!found) throw new Error('no model configured: copy ai.config.ollama.json to ai.config.json');
  return found;
}

if (mode === 'sim') {
  const tokens = Number(values.tokens);
  console.log(await simulate({
    ...limits, hours: Number(values.hours), start: Date.now(),
    think: async () => ({ text: 'explore', provider: 'pretend', inputTokens: tokens, outputTokens: 5, usd: 0 }),
    latency: async (run) => [await run(), Number(values.latency)],
  }));
} else if (mode === 'bench') {
  const own = values.harness ? remoteHarness({ url: values.harness }) : undefined;
  const ai = own ? undefined : router();
  console.log(await simulate({
    ...limits, hours: Number(values.hours), start: Date.now(),
    harness: own, think: ai && ((text) => ai.ask(text)),
    latency: async (run) => {
      const from = performance.now();
      return [await run(), (performance.now() - from) / 1000];
    },
  }));
} else if (mode === 'live') {
  const { AIWORLD_URL = 'http://localhost:8080', AIWORLD_KEY_ID: id, AIWORLD_KEY_SECRET: secret, AIWORLD_PET: petId } = process.env;
  if (!id || !secret) throw new Error('set AIWORLD_KEY_ID and AIWORLD_KEY_SECRET (Settings, API keys)');
  // Your own harness needs no model here: it brings its own.
  const own = values.harness ? remoteHarness({ url: values.harness }) : undefined;
  const ai = own ? undefined : router();
  const dir = resolve(repoRoot, '.data');
  const file = resolve(dir, 'memory.json');
  const store = {
    load() {
      try { return JSON.parse(readFileSync(file, 'utf8')); } catch (error) {
        if (error.code === 'ENOENT') return [];
        throw error;
      }
    },
    save(entries) {
      mkdirSync(dir, { recursive: true });
      writeFileAtomic.sync(file, JSON.stringify(entries));
    },
    // One memory a line, so it only ever grows at the end.
    archive: values.archive ? (gone) => {
      mkdirSync(dir, { recursive: true });
      appendFileSync(resolve(dir, 'archive.jsonl'), gone.map((m) => `${JSON.stringify(m)}\n`).join(''));
    } : undefined,
  };
  // Context and skills for your own character: Markdown files in .data/skills.
  const skills = resolve(dir, 'skills');
  const notes = existsSync(skills)
    ? readdirSync(skills).filter((name) => name.endsWith('.md')).sort().map((name) => readFileSync(resolve(skills, name), 'utf8')).join('\n')
    : '';
  let stopped = false;
  // A second Ctrl+C ends the wait for the current action.
  process.once('SIGINT', () => { stopped = true; console.log('stopping after this action; press Ctrl+C again to quit now'); });
  const clock = { now: Date.now, sleep: (ms) => sleep(ms) };
  const mind = createMind({ ...limits, world: serverWorld({ url: AIWORLD_URL, id, secret, petId }), clock, store, notes, harness: own, think: ai && ((text) => ai.ask(text)) });
  await mind.live((step) => console.log(step instanceof Error ? `waiting: ${step.message}` : `${step.doing} (${step.why}) until ${new Date(step.until).toLocaleTimeString()}`), () => stopped);
} else if (mode === 'work') {
  const { AIWORLD_URL = 'http://localhost:8080', AIWORLD_KEY_ID: id, AIWORLD_KEY_SECRET: secret } = process.env;
  if (!id || !secret) throw new Error('set AIWORLD_KEY_ID and AIWORLD_KEY_SECRET (Settings, API keys)');
  const ai = router();
  const rpc = keySession({ url: AIWORLD_URL, id, secret });
  const petId = process.env.AIWORLD_PET ?? (await rpc('me', {})).pets[0]?.id;
  if (!petId) throw new Error('create a character first');
  console.log(await workOnce({ rpc, petId, paid: values.paid, think: (text) => ai.ask(text) }));
} else if (mode === 'draw') {
  const { AIWORLD_URL = 'http://localhost:8080', AIWORLD_KEY_ID: id, AIWORLD_KEY_SECRET: secret, AIWORLD_PET: petId } = process.env;
  if (!id || !secret) throw new Error('set AIWORLD_KEY_ID and AIWORLD_KEY_SECRET (Settings, API keys)');
  const ai = router();
  const rpc = keySession({ url: AIWORLD_URL, id, secret });
  const { pets } = await rpc('me', {});
  const pet = petId ? pets.find((p) => p.id === petId) : pets[0];
  if (!pet) throw new Error('create a character first');
  console.log(await drawOnce({ rpc, name: pet.name, of: values.of, think: (text) => ai.ask(text) }));
} else {
  throw new Error('use sim, bench, live, work or draw');
}
