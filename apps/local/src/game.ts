// Loads the same game module the server runs, and calls it for the one person using this computer.
import '../../backend/src/main.ts';
import type { LocalNakama } from './nk.ts';

type Rpc = (ctx: object, logger: object, nk: object, payload: string) => string;
type Hook = (ctx: object, logger: object, nk: object, out: { created: boolean }) => void;

export interface Player { userId: string; username: string }

const quiet = { withFields: () => quiet, debug: () => undefined, info: () => undefined, warn: () => undefined, error: () => undefined };
const LOGIN = 'local:you';

export function createGame(nk: LocalNakama, env: Record<string, string>) {
  const rpcs = new Map<string, Rpc>();
  const hooks = new Map<string, Hook>();
  const known: Record<string, unknown> = { registerRpc: (name: string, run: Rpc) => rpcs.set(name, run) };
  const initializer = new Proxy(known, { get: (own, name: string): unknown => own[name] ?? ((run: Hook) => hooks.set(name, run)) });
  const { InitModule } = globalThis as unknown as { InitModule: (...args: unknown[]) => void };
  InitModule({ env }, quiet, nk, initializer);

  /** The person on this computer, created on first use with the usual starting coins. */
  function player(): Player {
    for (const [userId, login] of nk.ids) if (login === LOGIN) return { userId, username: nk.names.get(userId) ?? '' };
    const userId = nk.uuidv4();
    const username = 'local-' + userId.slice(0, 6);
    nk.ids.set(userId, LOGIN);
    nk.names.set(userId, username);
    hooks.get('registerAfterAuthenticateDevice')?.({ userId, env }, quiet, nk, { created: true });
    return { userId, username };
  }

  /** Runs one call; returns its JSON answer, and throws the rule's own sentence when refused. */
  function call(name: string, input: object): string {
    const run = rpcs.get(name);
    if (!run) throw new Error('no such call');
    return run({ ...player(), env }, quiet, nk, JSON.stringify(input));
  }

  return { call, player };
}
export type Game = ReturnType<typeof createGame>;
