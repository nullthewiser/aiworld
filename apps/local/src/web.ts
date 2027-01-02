// The small front door the screens already know: the same paths the gateway serves, for this computer only.
import { timingSafeEqual } from 'node:crypto';
import Fastify, { type FastifyInstance } from 'fastify';
import files from '@fastify/static';
import { chooseMemory, type MemoryChoice } from '../../../packages/ai/src/memory.ts';
import type { Backups } from './backup.ts';
import type { memories } from './memories.ts';
import type { ModelChoice } from './model.ts';
import type { Surroundings } from './surroundings.ts';

export const COOKIE = 'aiworld_local';

export interface FrontDoor { root: string; token: string; call(name: string, input: object): string | Promise<string>; model: Pick<ModelChoice, 'status' | 'choose' | 'ready' | 'test' | 'setOffline'>; memory: ReturnType<typeof memories>; around: Surroundings; report(): Promise<string>; copies: Backups; measured(signal: 'metrics' | 'logs', batch: object): Promise<void> }

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** What a player uses when something goes wrong: a copy of the game, performance numbers and diagnostics. */
function supportRoutes(app: FastifyInstance, door: FrontDoor) {
  app.get('/bff/backup', () => door.copies.take());
  // A long-lived character's backup is bigger than an ordinary request.
  app.post<{ Body: object | undefined }>('/bff/restore', { bodyLimit: 32 * 1024 * 1024 }, (req, reply) => {
    try {
      door.copies.put(req.body);
      return reply.code(204).send();
    } catch (error) {
      return reply.code(400).send({ message: (error as Error).message });
    }
  });
  app.post<{ Params: { signal: string }; Body: object | undefined }>('/bff/telemetry/:signal', async (req, reply) => {
    const { signal } = req.params;
    if (signal !== 'metrics' && signal !== 'logs') return reply.code(404).send();
    await door.measured(signal, req.body ?? {});
    return {};
  });
  app.get('/bff/diagnostics', async () => ({ text: await door.report() }));
}

function memoryRoutes(app: FastifyInstance, door: FrontDoor) {
  // The id names a file, so the schema lets only ids through.
  const params = { type: 'object', properties: { petId: { type: 'string', pattern: '^[\\w-]+$' } } };
  const body = { type: 'object', required: ['at', 'choice'], properties: { at: { type: 'number' }, choice: { enum: ['keep', 'release', 'forget'] } } };
  app.get<{ Params: { petId: string } }>('/bff/memories/:petId', { schema: { params } }, (req) => door.memory.of(req.params.petId).load());
  app.post<{ Params: { petId: string }; Body: { at: number; choice: MemoryChoice } }>('/bff/memories/:petId', { schema: { params, body } }, (req, reply) => {
    const file = door.memory.of(req.params.petId);
    file.save(chooseMemory(file.load(), req.body.at, req.body.choice));
    return reply.code(204).send();
  });
}

export async function frontDoor(door: FrontDoor) {
  const { root, token } = door;
  const app = Fastify();
  await app.register(files, { root });
  app.addHook('onRequest', async (req, reply) => {
    // Only this address: a web page elsewhere cannot point a name at us and be answered.
    if (req.hostname !== '127.0.0.1') return reply.code(421).send();
    if (!req.url.startsWith('/bff/')) return;
    // Other programs and pages on this computer do not have the window's cookie.
    const cookies = (req.headers.cookie ?? '').split('; ');
    if (!cookies.some((c) => same(c, `${COOKIE}=${token}`))) return reply.code(401).send({ message: 'open this from the app' });
    if (req.method !== 'GET' && req.headers['x-csrf'] !== '1') return reply.code(403).send({ message: 'refused' });
  });
  app.get('/bff/user', () => ({ signedIn: true, name: 'you', staffHere: false, local: true }));
  // The screens shared with the online game: nobody signs in or out here, and there are no API keys.
  app.get('/bff/login', (_req, reply) => reply.redirect('/'));
  app.post('/bff/logout', (_req, reply) => reply.code(204).send());
  app.get('/bff/keys', () => []);
  memoryRoutes(app, door);
  app.post<{ Body: { name?: unknown; temperature?: unknown } | undefined }>('/bff/weather', (req, reply) => {
    door.around.tell(req.body);
    return reply.code(204).send();
  });
  app.get('/bff/ai', () => door.model.status());
  supportRoutes(app, door);
  app.post<{ Body: { offline?: unknown } | undefined }>('/bff/offline', (req, reply) => {
    door.model.setOffline(req.body?.offline === true);
    return reply.code(204).send();
  });
  app.post('/bff/ai/test', () => door.model.test());
  app.post<{ Body: object | undefined }>('/bff/ai', async (req, reply) => {
    try {
      await door.model.choose(req.body ?? {});
      return await reply.code(204).send();
    } catch (error) {
      return reply.code(400).send({ message: (error as Error).message });
    }
  });
  app.post<{ Params: { id: string }; Body: object }>('/bff/rpc/:id', async (req, reply) => {
    // Talking may need a fresh sign-in token first.
    if (req.params.id === 'pet_talk') await door.model.ready();
    try {
      return await reply.type('application/json').send(await door.call(req.params.id, req.body as object));
    } catch (error) {
      return reply.code(400).send({ message: (error as Error).message });
    }
  });
  return app;
}
