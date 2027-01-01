import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { newState, tick, type Profile } from '../../packages/core/src/world.ts';
import { routerFromEnv } from '../../packages/ai/src/config.ts';
import { decide } from '../../packages/ai/src/decide.ts';

const root = resolve(import.meta.dirname, '../web/dist');
const profile = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../packages/core/config/animal.json'), 'utf8')) as Profile;
let state = newState();

/** `later` schedules the next tick; tests pass their own so nothing waits. */
export async function buildApp(later: (run: () => Promise<void>, ms: number) => NodeJS.Timeout = (run, ms) => setTimeout(() => void run(), ms)) {
  const app = Fastify();
  const router = routerFromEnv();
  let by = 'rules';
  let timer: NodeJS.Timeout;
  let closed = false;
  // One tick at a time, so a slow model never stacks up calls.
  async function step() {
    try {
      const choice = await decide(router, state, profile);
      state = tick(state, profile, () => choice.action);
      by = choice.by;
    } catch (error) {
      console.error('tick failed', (error as Error).message);
    }
    if (!closed) timer = later(step, Number(process.env.TICK_MS ?? (router ? 30_000 : 5000)));
  }
  await app.register(fastifyStatic, { root });
  app.get('/api/state', () => ({ ...state, by }));
  app.get('/api/ai', () => ({ enabled: !!router, providers: router?.status() ?? [] }));
  timer = later(step, 1000);
  app.addHook('onClose', (_app, done) => { closed = true; clearTimeout(timer); done(); });
  return app;
}
