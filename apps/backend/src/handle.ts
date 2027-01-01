// The one path every call takes: signed in, parsed, logged, answered.
import { gate, markScripted } from './staff.ts';
import type { Call } from './store.ts';

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));

export interface Host { ctx: nkruntime.Context; logger: nkruntime.Logger; nk: nkruntime.Nakama }

export function handle(name: string, { ctx, logger, nk }: Host, payload: string, op: (call: Call, req: object) => unknown): string {
  if (!ctx.userId) throw Error('sign in first');
  // Ids only: names and payloads can hold personal data.
  const programmatic = ctx.vars?.via === 'key';
  const log = logger.withFields({ rpc: name, userId: ctx.userId, programmatic: String(programmatic) });
  const started = Date.now();
  try {
    const req = (payload ? JSON.parse(payload) : {}) as object;
    const admins = (ctx.env.ADMINS ?? '').split(',').filter(Boolean);
    const call: Call = { nk, userId: ctx.userId, username: ctx.username ?? '', now: started, programmatic, admins, env: ctx.env };
    gate(call, name);
    if (programmatic) markScripted(call);
    const out = op(call, req);
    log.debug('answered in %d ms', Date.now() - started);
    return JSON.stringify(out);
  } catch (e) {
    log.warn('refused after %d ms: %s', Date.now() - started, reason(e));
    throw e;
  }
}
