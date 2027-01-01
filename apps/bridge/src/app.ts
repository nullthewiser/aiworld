// The one contract every world adapter speaks. OpenAPI is generated from these schemas.
import Fastify from 'fastify';
import swagger from '@fastify/swagger';

export type Command =
  | { type: 'show'; characterId: string; name: string; near: string }
  | { type: 'say'; characterId: string; text: string };

const id = { type: 'string', pattern: '^[A-Za-z0-9_-]{1,40}$' } as const;
const command = {
  oneOf: [
    { type: 'object', required: ['type', 'characterId', 'name', 'near'], additionalProperties: false, properties: { type: { const: 'show' }, characterId: id, name: id, near: id } },
    { type: 'object', required: ['type', 'characterId', 'text'], additionalProperties: false, properties: { type: { const: 'say' }, characterId: id, text: { type: 'string', minLength: 1, maxLength: 200 } } },
  ],
} as const;
const event = {
  type: 'object', required: ['type', 'player'], additionalProperties: false,
  properties: { type: { enum: ['joined', 'left'] }, player: id },
} as const;

// tokens: world name -> secret. adminToken may queue commands (the AI worker will hold it).
export async function buildApp(tokens: Record<string, string>, adminToken: string) {
  const app = Fastify({ ajv: { customOptions: { removeAdditional: false, coerceTypes: false } } });
  await app.register(swagger, { openapi: { info: { title: 'World bridge', version: '1' }, components: { securitySchemes: { token: { type: 'http', scheme: 'bearer' } } } } });

  const queues = new Map<string, Command[]>();
  const players = new Map<string, Set<string>>();
  const bearer = (header = '') => header.replace(/^Bearer /, '');
  const params = { type: 'object', required: ['world'], properties: { world: id } } as const;
  const security = [{ token: [] }];
  const worldOnly = async (req: any, reply: any) => {
    const expected = Object.hasOwn(tokens, req.params.world) ? tokens[req.params.world] : '';
    if (!expected || bearer(req.headers.authorization) !== expected) return reply.code(401).send({ error: 'unauthorised' });
  };
  const adminOnly = async (req: any, reply: any) => {
    if (!adminToken || bearer(req.headers.authorization) !== adminToken) return reply.code(401).send({ error: 'unauthorised' });
  };

  app.post('/v1/worlds/:world/events', { schema: { operationId: 'sendEvent', security, params, body: event }, preValidation: worldOnly }, async (req: any, reply) => {
    const set = players.get(req.params.world) ?? new Set<string>();
    players.set(req.params.world, set);
    if (req.body.type === 'joined') set.add(req.body.player); else set.delete(req.body.player);
    return reply.code(204).send();
  });
  app.get('/v1/worlds/:world/players', { schema: { operationId: 'listPlayers', security, params }, preValidation: adminOnly }, async (req: any) => [...(players.get(req.params.world) ?? [])]);
  app.post('/v1/worlds/:world/commands', { schema: { operationId: 'queueCommand', security, params, body: command }, preValidation: adminOnly }, async (req: any, reply) => {
    if (!Object.hasOwn(tokens, req.params.world)) return reply.code(404).send({ error: 'unknown world' });
    const queue = queues.get(req.params.world) ?? [];
    if (queue.length >= 100) return reply.code(429).send({ error: 'queue full' });
    queues.set(req.params.world, [...queue, req.body]);
    return reply.code(202).send();
  });
  // Adapters poll: works for game servers that cannot accept connections.
  app.get('/v1/worlds/:world/commands', { schema: { operationId: 'takeCommands', security, params }, preValidation: worldOnly }, async (req: any) => {
    const queue = queues.get(req.params.world) ?? [];
    queues.delete(req.params.world);
    return { commands: queue };
  });
  await app.ready();
  return app;
}
