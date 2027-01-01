import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { newState, tick, type Profile } from '../../packages/core/src/world.ts';
import { routerFromEnv } from '../../packages/ai/src/config.ts';
import { decide } from '../../packages/ai/src/decide.ts';

const root = resolve(import.meta.dirname, '../web/dist');
const profile: Profile = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../packages/core/config/animal.json'), 'utf8'));
let state = newState();

export async function buildApp() {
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
    if (!closed) timer = setTimeout(step, Number(process.env.TICK_MS ?? (router ? 30_000 : 5000)));
  }
  await app.register(fastifyStatic, { root });
  app.get('/api/state', () => ({ ...state, by }));
  app.get('/api/ai', () => ({ enabled: !!router, providers: router?.status() ?? [] }));
  timer = setTimeout(step, 1000);
  app.addHook('onClose', async () => { closed = true; clearTimeout(timer); });
  return app;
}
