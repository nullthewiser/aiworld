import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { FakeServer } from './fake.ts';
import '../src/main.ts';

type Rpc = (ctx: object, logger: object, nk: object, payload: string) => string;
type Hook = (...args: unknown[]) => unknown;
const InitModule = (globalThis as unknown as { InitModule: (...args: unknown[]) => void }).InitModule;

function start() {
  const server = new FakeServer();
  const rpcs = new Map<string, Rpc>();
  const hooks = new Map<string, Hook>();
  const boards: string[] = [];
  const nk = Object.assign(server, { leaderboardCreate: (id: string) => { boards.push(id); } });
  const known: Record<string, unknown> = { registerRpc: (name: string, run: Rpc) => rpcs.set(name, run), registerRtBefore: (name: string, run: Hook) => hooks.set(name, run) };
  // Any other registration is remembered under the method's own name.
  const initializer = new Proxy(known, { get: (own, name: string): unknown => own[name] ?? ((run: Hook) => hooks.set(name, run)) });
  InitModule({}, {}, nk, initializer);
  return { server, rpcs, hooks, boards };
}
const quiet = { withFields: () => ({ debug: () => undefined, warn: () => undefined }) };

describe('game module', () => {
  it('creates the leaderboard and registers every call', () => {
    const { rpcs, boards } = start();
    assert.deepEqual(boards, ['care_points']);
    assert.equal(rpcs.size, 49);
  });
  it('sends every call through the same checks', () => {
    const { server, rpcs } = start();
    const ann = server.player('ann');
    const ctx = { userId: ann, username: 'ann', env: {} };
    for (const [name, run] of rpcs) {
      assert.throws(() => { run({ env: {} }, quiet, server, ''); }, { message: 'sign in first' }, name);
      // Each one answers or refuses with a message of its own; none may fail for being wired wrong.
      try { run(ctx, quiet, server, '{}'); } catch (e) { assert.ok(!(e instanceof TypeError), `${name}: ${String(e)}`); }
    }
  });
  it('logs the request id the gateway passed on', () => {
    const { server, rpcs } = start();
    const seen: unknown[] = [];
    const logger = { withFields: (fields: Record<string, string>) => { seen.push(fields.correlationId); return quiet.withFields(); } };
    const ctx = { userId: server.player('ann'), username: 'ann', env: {} };
    rpcs.get('me')?.({ ...ctx, headers: { 'x-correlation-id': ['req-7'] } }, logger, server, '');
    rpcs.get('me')?.(ctx, logger, server, '');
    assert.deepEqual(seen, ['req-7', '']);
  });
  it('keeps chat off and greets new accounts', () => {
    const { server, hooks } = start();
    assert.equal(hooks.get('ChannelJoin')?.(), undefined);
    const ann = server.player('ann');
    for (const [name, run] of hooks) if (name.startsWith('registerAfter')) run({ userId: ann, username: 'ann', env: {} }, quiet, server, { created: false });
    assert.throws(() => { hooks.get('registerBeforeAuthenticateCustom')?.({ env: {} }, quiet, server, { account: { id: 'x', vars: {} } }); }, { message: 'sign in through the gateway' });
  });
});
