// Loads the same game module the server runs, and calls it for the one person using this computer.
import '../../backend/src/main.ts';
import type { Send } from './http.ts';
import { LocalNakama, type Http } from './nk.ts';

type Rpc = (ctx: object, logger: object, nk: object, payload: string) => string;
type Hook = (ctx: object, logger: object, nk: object, out: { created: boolean }) => void;

export interface Player { userId: string; username: string }

const silent = () => undefined;
const quiet = { withFields: () => ({ debug: silent, warn: silent }) };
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
    for (const [userId, login] of nk.ids) if (login === LOGIN) return { userId, username: String(nk.names.get(userId)) };
    const userId = nk.uuidv4();
    const username = 'local-' + userId.slice(0, 6);
    nk.ids.set(userId, LOGIN);
    nk.names.set(userId, username);
    hooks.get('registerAfterAuthenticateDevice')?.({ userId, env }, quiet, nk, { created: true });
    return { userId, username };
  }

  function run(on: LocalNakama, who: Player, name: string, input: object): string {
    const rpc = rpcs.get(name);
    if (!rpc) throw new Error('no such call');
    return rpc({ ...who, env }, quiet, on, JSON.stringify(input));
  }

  /** Runs one call; returns its JSON answer, and throws the rule's own sentence when refused. */
  const call = (name: string, input: object): string => run(nk, player(), name, input);

  /**
   * A call that asks the model, without holding everything else up while it writes. The rules expect the answer
   * at once, so they run first on a copy to learn the question, then again for real once the answer is here.
   */
  async function ask(name: string, input: object, send: Send): Promise<string> {
    const who = player();
    let asked: Parameters<Http> | undefined;
    const copy = new LocalNakama((...question) => {
      asked = question;
      return { code: 503, body: '' };
    });
    copy.restore(nk.snapshot());
    try {
      run(copy, who, name, input);
    } catch (error) {
      // Refused before asking anything: that is the answer.
      if (!asked) throw error;
    }
    if (!asked) return call(name, input);
    const answer = await send(...asked);
    return nk.answering(answer, () => call(name, input));
  }

  return { call, ask, player };
}
export type Game = ReturnType<typeof createGame>;
