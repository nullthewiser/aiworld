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
export const hasGateway = () => (behindGateway ??= fetch('bff/user')
  .then((res) => res.ok && (res.headers.get('content-type')?.includes('json') ?? false))
  .catch(() => false));

/** Whether this address is the one the staff screen lives on. The server enforces it either way. */
export async function staffHere(): Promise<boolean> {
  if (!await hasGateway()) return true;
  const user = await (await fetch('bff/user')).json() as { staffHere?: boolean };
  return user.staffHere !== false;
}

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

export interface ApiKey { id: string; name: string; ends: string }

// Keys are managed only through the gateway, by the signed-in person.
async function keys(method: string, path = '', body?: object): Promise<unknown> {
  const res = await fetch('bff/keys' + path, { method, headers: { 'X-CSRF': '1', 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  if (res.status === 401) throw new SignInNeeded();
  if (res.status === 204) return undefined;
  const answer = await res.json() as { message?: string };
  if (!res.ok) throw new Refused(answer.message ?? res.statusText);
  return answer;
}
export const listKeys = async (): Promise<ApiKey[]> => await keys('GET') as ApiKey[];
export const createKey = async (name: string, days: number): Promise<ApiKey & { secret: string }> => await keys('POST', '', { name, days }) as ApiKey & { secret: string };
export const deleteKey = async (id: string): Promise<void> => { await keys('DELETE', '/' + encodeURIComponent(id)); };
