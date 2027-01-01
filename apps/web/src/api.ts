// The one way screens talk to the game server. Behind the gateway the browser holds only a cookie;
// without it (desktop, mobile, dev) it signs in with a device id.
import { Client, type Session } from '@heroiclabs/nakama-js';
import type { Rpc } from '@creature/domain';

const env = import.meta.env;
const client = new Client(env.VITE_NAKAMA_KEY ?? 'defaultkey', env.VITE_NAKAMA_HOST ?? (location.hostname === '' ? '127.0.0.1' : location.hostname), env.VITE_NAKAMA_PORT ?? '7350', env.VITE_NAKAMA_SSL === 'true');

/** The server answered with a rule or sign-in error. */
export class Refused extends Error {}
export class SignInNeeded extends Refused {}

// Nakama adds the script position to rule errors; players only need the sentence.
const sentence = (message: string) => message.replace(/^(GoError: |Error: )+/, '').split(' at ')[0] ?? message;

let behindGateway: Promise<boolean> | undefined;
const hasGateway = () => (behindGateway ??= fetch('bff/user')
  .then((res) => res.ok && (res.headers.get('content-type')?.includes('json') ?? false))
  .catch(() => false));

async function viaGateway(id: string, input: object): Promise<unknown> {
  const res = await fetch('bff/rpc/' + id, { method: 'POST', headers: { 'X-CSRF': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
  if (res.status === 401) throw new SignInNeeded();
  const body = await res.json() as { message?: string };
  if (!res.ok) throw new Refused(sentence(body.message ?? res.statusText));
  return body;
}

let session: Session | undefined;
async function signedIn(): Promise<Session> {
  if (session && !session.isexpired(Date.now() / 1000)) return session;
  let id = localStorage.getItem('device');
  if (!id) localStorage.setItem('device', (id = crypto.randomUUID()));
  return (session = await client.authenticateDevice(id, true));
}

async function direct(id: string, input: object): Promise<unknown> {
  try {
    return (await client.rpc(await signedIn(), id, input)).payload;
  } catch (e) {
    // Nakama returns rule errors as a Response; anything else means it is unreachable.
    if (!(e instanceof Response)) throw e;
    const body = await e.json() as { message: string };
    throw new Refused(sentence(body.message));
  }
}

export async function call<K extends keyof Rpc>(id: K, input: Rpc[K]['in']): Promise<Rpc[K]['out']> {
  return (await hasGateway() ? viaGateway(id, input) : direct(id, input)) as Promise<Rpc[K]['out']>;
}
