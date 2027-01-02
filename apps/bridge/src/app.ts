// The one contract every world adapter speaks. OpenAPI is generated from these schemas.
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import swagger from '@fastify/swagger';
import { createHash, timingSafeEqual } from 'node:crypto';
import { Webhook } from 'standardwebhooks';

export type Command =
  | { type: 'show'; characterId: string; name: string; near: string }
  | { type: 'say'; characterId: string; text: string };

interface InWorld { Params: { world: string } }
interface Event extends InWorld { Body: { type: 'joined' | 'left'; player: string } }
interface Queue extends InWorld { Body: Command }

const id = { type: 'string', pattern: '^[A-Za-z0-9_-]{1,40}$' } as const;
// Character names may have spaces and apostrophes.
const name = { type: 'string', pattern: "^[A-Za-z0-9 '_-]{1,40}$" } as const;
const command = {
  oneOf: [
    { type: 'object', required: ['type', 'characterId', 'name', 'near'], additionalProperties: false, properties: { type: { const: 'show' }, characterId: id, name, near: id } },
    { type: 'object', required: ['type', 'characterId', 'text'], additionalProperties: false, properties: { type: { const: 'say' }, characterId: id, text: { type: 'string', minLength: 1, maxLength: 200 } } },
  ],
} as const;
const event = {
  type: 'object', required: ['type', 'player'], additionalProperties: false,
  properties: { type: { enum: ['joined', 'left'] }, player: id },
} as const;

// Comparing digests takes the same time however much of a guess is right.
// A world may sign each request (standardwebhooks) so that its secret never travels.
function signed(secret: string, body: string, headers: Record<string, unknown>): boolean {
  try {
    new Webhook(secret, { format: 'raw' }).verify(body, headers as Record<string, string>);
    return true;
  } catch {
    return false;
  }
}
const digest = (text: string) => createHash('sha256').update(text).digest();
const matches = (given: string, expected: string) => expected !== '' && timingSafeEqual(digest(given), digest(expected));

// tokens: world name -> secret. adminToken may queue commands (the AI worker will hold it).
export async function buildApp(tokens: Record<string, string>, adminToken: string) {
  const app = Fastify({ ajv: { customOptions: { removeAdditional: false, coerceTypes: false } } });
  await app.register(swagger, { openapi: { info: { title: 'World bridge', version: '1' }, components: { securitySchemes: { token: { type: 'http', scheme: 'bearer' } } } } });

  // The exact bytes are what was signed.
  const bodies = new WeakMap<object, string>();
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (req, body, done) => {
    bodies.set(req, String(body));
    try {
      done(null, JSON.parse(String(body)) as unknown);
    } catch {
      done(Object.assign(new Error('body is not JSON'), { statusCode: 400 }));
    }
  });
  const queues = new Map<string, Command[]>();
  const players = new Map<string, Set<string>>();
  const bearer = (header = '') => header.replace(/^Bearer /, '');
  const params = { type: 'object', required: ['world'], properties: { world: id } } as const;
  const security = [{ token: [] }];
  const worldOnly = async (req: FastifyRequest, reply: FastifyReply) => {
    const { world } = (req as FastifyRequest<InWorld>).params;
    const expected = Object.hasOwn(tokens, world) ? String(tokens[world]) : '';
    const trusted = matches(bearer(req.headers.authorization), expected) || (expected !== '' && signed(expected, bodies.get(req) ?? '', req.headers));
    if (!trusted) return reply.code(401).send({ error: 'unauthorised' });
  };
  const adminOnly = async (req: FastifyRequest, reply: FastifyReply) => {
    if (!matches(bearer(req.headers.authorization), adminToken)) return reply.code(401).send({ error: 'unauthorised' });
  };

  app.post<Event>('/v1/worlds/:world/events', { schema: { operationId: 'sendEvent', security, params, body: event }, preValidation: worldOnly }, async (req, reply) => {
    const set = players.get(req.params.world) ?? new Set<string>();
    players.set(req.params.world, set);
    if (req.body.type === 'joined') set.add(req.body.player); else set.delete(req.body.player);
    return reply.code(204).send();
  });
  app.get<InWorld>('/v1/worlds/:world/players', { schema: { operationId: 'listPlayers', security, params }, preValidation: adminOnly }, (req) => [...(players.get(req.params.world) ?? [])]);
  app.post<Queue>('/v1/worlds/:world/commands', { schema: { operationId: 'queueCommand', security, params, body: command }, preValidation: adminOnly }, async (req, reply) => {
    if (!Object.hasOwn(tokens, req.params.world)) return reply.code(404).send({ error: 'unknown world' });
    const queue = queues.get(req.params.world) ?? [];
    if (queue.length >= 100) return reply.code(429).send({ error: 'queue full' });
    queues.set(req.params.world, [...queue, req.body]);
    return reply.code(202).send();
  });
  // Adapters poll: works for game servers that cannot accept connections.
  app.get<InWorld>('/v1/worlds/:world/commands', { schema: { operationId: 'takeCommands', security, params }, preValidation: worldOnly }, (req) => {
    const queue = queues.get(req.params.world) ?? [];
    queues.delete(req.params.world);
    return { commands: queue };
  });
  await app.ready();
  return app;
}
