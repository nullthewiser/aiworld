// The one way screens talk to the game server. Behind the gateway the browser holds only a cookie;
// without it (desktop, mobile, dev) it signs in with a device id.
import { Client, type Session } from '@heroiclabs/nakama-js';
import type { AiChoice, AiStatus } from '@creature/domain';
import type { Rpc } from '@creature/domain';
import { log } from './app-log.ts';
import type { Log } from './log.ts';

/** The server answered with a rule or sign-in error. */
export class Refused extends Error {}
export class SignInNeeded extends Refused {}

// Nakama adds the script position to rule errors; players only need the sentence.
const sentence = (message: string) => message.replace(/^(GoError: |Error: )+/, '').split(' at ', 1).join('');

export interface ApiKey { id: string; name: string; ends: string; scopes?: string[] }

export type Env = Partial<Record<'VITE_NAKAMA_KEY' | 'VITE_NAKAMA_HOST' | 'VITE_NAKAMA_PORT' | 'VITE_NAKAMA_SSL', string>>;

/** The parts of the game server's client that are used here. */
export type Server = Pick<Client, 'authenticateDevice' | 'rpc'>;

export function server(env: Env, hostname: string): Client {
  const local = hostname === '' ? '127.0.0.1' : hostname;
  return new Client(env.VITE_NAKAMA_KEY ?? 'defaultkey', env.VITE_NAKAMA_HOST ?? local, env.VITE_NAKAMA_PORT ?? '7350', env.VITE_NAKAMA_SSL === 'true');
}

interface Web { fetch: typeof fetch; storage: Pick<Storage, 'getItem' | 'setItem'>; log: Pick<Log, 'warn' | 'debug'> }

// Each call carries its own id, which the gateway and the game server put on their log lines too.
async function traced(web: Web, path: string, method: string, body?: object): Promise<Response> {
  const ref = crypto.randomUUID();
  const what = `${method} ${path} ref ${ref}`;
  const headers = { 'X-CSRF': '1', 'Content-Type': 'application/json', 'X-Correlation-ID': ref };
  const res = await web.fetch(path, { method, headers, body: body && JSON.stringify(body) }).catch((e: unknown) => {
    web.log.warn('call.unreachable', what);
    throw e;
  });
  // A refusal is part of the game; only a server fault is worth a warning.
  if (!res.ok) web.log[res.status >= 500 ? 'warn' : 'debug']('call.failed', `${res.status} ${what}`);
  return res;
}

/** A thing a character remembers, as the screens show it. */
export interface Remembered { at: number; text: string; kept?: boolean }

/** What only the game on your own computer has. */
function localApi(fetch: Web['fetch'], here: () => Promise<boolean>) {
  async function localAi(): Promise<AiStatus | undefined> {
    return await here() ? await (await fetch('bff/ai')).json() as AiStatus : undefined;
  }
  async function send(path: string, body: object): Promise<Response> {
    const res = await fetch(path, { method: 'POST', headers: { 'X-CSRF': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) throw new Refused((await res.json() as { message: string }).message);
    return res;
  }
  const chooseModel = async (choice: AiChoice): Promise<void> => { await send('bff/ai', choice); };
  const testModel = async () => await (await send('bff/ai/test', {})).json() as { ok: boolean; reply: string };
  /** Nothing on a shared server: memories stay with whoever runs the loop. */
  async function memoriesOf(petId: string): Promise<Remembered[] | undefined> {
    return await here() ? await (await fetch('bff/memories/' + encodeURIComponent(petId))).json() as Remembered[] : undefined;
  }
  async function chooseMemory(petId: string, at: number, choice: 'keep' | 'release' | 'forget'): Promise<void> {
    await fetch('bff/memories/' + encodeURIComponent(petId), { method: 'POST', headers: { 'X-CSRF': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ at, choice }) });
  }
  async function tellWeather(seen: { name: string; temperature: number } | undefined): Promise<void> {
    if (await here()) await fetch('bff/weather', { method: 'POST', headers: { 'X-CSRF': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(seen ?? {}) });
  }
  /** Text the player can send when asking for help; undefined when playing on a shared server. */
  async function diagnostics(): Promise<string | undefined> {
    return await here() ? ((await (await fetch('bff/diagnostics')).json()) as { text: string }).text : undefined;
  }
  /** The licence notices shipped with the desktop app. */
  async function licences(): Promise<string> {
    const parts = await Promise.all(['licences-app.txt', 'licences-computer.txt'].map(async (file) => {
      const answer = await fetch(file);
      return answer.ok ? answer.text() : '';
    }));
    return parts.join('\n');
  }

  const takeBackup = async (): Promise<string> => (await fetch('bff/backup')).text();
  async function restoreBackup(text: string): Promise<void> {
    const answer = await fetch('bff/restore', { method: 'POST', headers: { 'X-CSRF': '1', 'Content-Type': 'application/json' }, body: text });
    if (!answer.ok) throw new Refused(((await answer.json()) as { message: string }).message);
  }

  /** The game on this computer enforces it for AI providers; a shared server has no such choice. */
  async function tellOffline(offline: boolean): Promise<void> {
    if (await here()) await fetch('bff/offline', { method: 'POST', headers: { 'X-CSRF': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ offline }) });
  }

  return { isLocal: here, localAi, chooseModel, testModel, memoriesOf, chooseMemory, tellWeather, tellOffline, diagnostics, licences, takeBackup, restoreBackup };
}

// This browser's own id, made on the first visit.
function deviceId(storage: Pick<Storage, 'getItem' | 'setItem'>): string {
  const kept = storage.getItem('device');
  if (kept) return kept;
  const made = crypto.randomUUID();
  storage.setItem('device', made);
  return made;
}

/** Everything the screens can ask for. The browser pieces are passed in, so tests can stand in for them. */
export function createApi(client: Server, web: Web) {
  let behindGateway: Promise<boolean> | undefined;
  const hasGateway = () => (behindGateway ??= web.fetch('bff/user')
    .then((res) => res.ok && (res.headers.get('content-type')?.includes('json') ?? false))
    .catch(() => false));

  /** Whether this address is the one the staff screen lives on. The server enforces it either way. */
  async function staffHere(): Promise<boolean> {
    if (!await hasGateway()) return true;
    const user = await (await web.fetch('bff/user')).json() as { staffHere?: boolean };
    return user.staffHere !== false;
  }

  /** API keys let scripts reach a shared server; the game on your own computer has none to give. */
  async function keysHere(): Promise<boolean> {
    if (!await hasGateway()) return false;
    const user = await (await web.fetch('bff/user')).json() as { local?: boolean };
    return user.local !== true;
  }

  async function viaGateway(id: string, input: object): Promise<unknown> {
    const res = await traced(web, 'bff/rpc/' + id, 'POST', input);
    if (res.status === 401) throw new SignInNeeded();
    const body = await res.json() as { message?: string };
    if (!res.ok) throw new Refused(sentence(body.message ?? res.statusText));
    return body;
  }

  let session: Session | undefined;
  async function signedIn(): Promise<Session> {
    if (session && !session.isexpired(Date.now() / 1000)) return session;
    session = await client.authenticateDevice(deviceId(web.storage), true);
    return session;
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

  async function call<K extends keyof Rpc>(id: K, input: Rpc[K]['in']): Promise<Rpc[K]['out']> {
    return (await hasGateway() ? viaGateway(id, input) : direct(id, input)) as Promise<Rpc[K]['out']>;
  }

  // Keys are managed only through the gateway, by the signed-in person.
  async function keys(method: string, path = '', body?: object): Promise<unknown> {
    const res = await traced(web, 'bff/keys' + path, method, body);
    if (res.status === 401) throw new SignInNeeded();
    if (res.status === 204) return undefined;
    const answer = await res.json() as { message?: string };
    if (!res.ok) throw new Refused(answer.message ?? res.statusText);
    return answer;
  }
  const listKeys = async (): Promise<ApiKey[]> => await keys('GET') as ApiKey[];
  const createKey = async (name: string, days: number, scopes: string[]): Promise<ApiKey & { secret: string }> => await keys('POST', '', { name, days, scopes }) as ApiKey & { secret: string };
  const deleteKey = async (id: string): Promise<void> => { await keys('DELETE', '/' + encodeURIComponent(id)); };

  /** Ends the browser session; the apps that talk to the game server directly forget theirs. */
  async function signOut(): Promise<void> {
    session = undefined;
    if (await hasGateway()) await web.fetch('bff/logout', { method: 'POST', headers: { 'X-CSRF': '1' } });
  }

  return { ...localApi(web.fetch, async () => await hasGateway() && !await keysHere()), signOut, call, hasGateway, keysHere, staffHere, listKeys, createKey, deleteKey };
}

export const { isLocal, localAi, chooseModel, testModel, memoriesOf, chooseMemory, tellWeather, tellOffline, diagnostics, licences, takeBackup, restoreBackup, signOut, call, keysHere, staffHere, listKeys, createKey, deleteKey } = createApi(
  server((import.meta as { env?: Env }).env ?? {}, globalThis.location.hostname),
  { fetch: (input, init) => globalThis.fetch(input, init), storage: { getItem: (k) => localStorage.getItem(k), setItem: (k, v) => { localStorage.setItem(k, v); } }, log });
