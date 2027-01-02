// The one path every call takes: signed in, parsed, logged, answered.
import { gate, markScripted } from './staff.ts';
import type { Call } from './store.ts';

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));
// Refusals are thrown as plain errors; these kinds only come from a mistake in the code.
const isFault = (e: unknown) => e instanceof TypeError || e instanceof RangeError || e instanceof ReferenceError;

export interface Host { ctx: nkruntime.Context; logger: nkruntime.Logger; nk: nkruntime.Nakama }

// A key made before permissions could be chosen may only look. A person signed in needs none.
const scopesOf = (ctx: nkruntime.Context): string[] => (ctx.vars?.via === 'key' ? (ctx.vars.may ?? 'look').split(' ') : []);

// The gateway passes its request id along, so one request can be followed through every service.
const requestId = (ctx: nkruntime.Context): string => ctx.headers?.['x-correlation-id']?.[0] ?? '';

// The calls with several moves, which a key is allowed one at a time.
function moveOf(name: string, req: object): string | undefined {
  const { move, collection } = req as { move?: unknown; collection?: unknown };
  if (name === 'market_do') return String(move);
  return name === 'commons_do' ? `${String(collection)}.${String(move)}` : undefined;
}

export function handle(name: string, { ctx, logger, nk }: Host, payload: string, op: (call: Call, req: object) => unknown): string {
  if (!ctx.userId) throw Error('sign in first');
  // Ids only: names and payloads can hold personal data.
  const programmatic = ctx.vars?.via === 'key';
  const log = logger.withFields({ rpc: name, userId: ctx.userId, programmatic: String(programmatic), correlationId: requestId(ctx) });
  const started = Date.now();
  try {
    const req = (payload ? JSON.parse(payload) : {}) as object;
    const admins = (ctx.env.ADMINS ?? '').split(',').filter(Boolean);
    const call: Call = { nk, userId: ctx.userId, username: ctx.username ?? '', now: started, programmatic, scopes: scopesOf(ctx), admins, env: ctx.env };
    gate(call, name, moveOf(name, req));
    if (programmatic) markScripted(call);
    const out = op(call, req);
    log.debug('answered in %d ms', Date.now() - started);
    return JSON.stringify(out);
  } catch (e) {
    if (isFault(e)) log.error('failed after %d ms: %s', Date.now() - started, reason(e));
    else log.warn('refused after %d ms: %s', Date.now() - started, reason(e));
    throw e;
  }
}
