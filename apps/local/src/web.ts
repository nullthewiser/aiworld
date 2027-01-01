// The small front door the screens already know: the same paths the gateway serves, for this computer only.
import { timingSafeEqual } from 'node:crypto';
import Fastify from 'fastify';
import files from '@fastify/static';

export const COOKIE = 'aiworld_local';

export interface FrontDoor { root: string; token: string; call(name: string, input: object): string }

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const sentence = (e: unknown) => (e instanceof Error ? e.message : String(e));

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
  app.post<{ Params: { id: string }; Body: object }>('/bff/rpc/:id', async (req, reply) => {
    try {
      return await reply.type('application/json').send(door.call(req.params.id, req.body as object));
    } catch (error) {
      return reply.code(400).send({ message: sentence(error) });
    }
  });
  return app;
}
