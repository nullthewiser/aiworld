// Behind the gateway the browser holds only a cookie. Without it (desktop, mobile, dev), device sign-in.
import { Client } from '@heroiclabs/nakama-js';
import type { Design } from '@creature/domain';

const client = new Client(import.meta.env.VITE_NAKAMA_KEY || 'defaultkey', import.meta.env.VITE_NAKAMA_HOST || location.hostname || '127.0.0.1', import.meta.env.VITE_NAKAMA_PORT || '7350', import.meta.env.VITE_NAKAMA_SSL === 'true');

// Set when the server answered with a rule or sign-in error.
export class Refused extends Error {}
export class SignInNeeded extends Refused {}

async function gateway(): Promise<{ signedIn: boolean } | undefined> {
  try {
    const res = await fetch('bff/user');
    return res.ok && res.headers.get('content-type')?.includes('json') ? await res.json() : undefined;
  } catch { return; }
}

export async function createPet(name: string, design: Design) {
  const user = await gateway();
  if (user) {
    if (!user.signedIn) throw new SignInNeeded();
    const res = await fetch('bff/rpc/pet_create', { method: 'POST', headers: { 'X-CSRF': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ name, design }) });
    if (res.status === 401) throw new SignInNeeded();
    if (!res.ok) throw new Refused((await res.json()).message);
    return res.json();
  }
  let id = localStorage.getItem('device');
  if (!id) localStorage.setItem('device', (id = crypto.randomUUID()));
  try {
    const session = await client.authenticateDevice(id, true);
    return (await client.rpc(session, 'pet_create', { name, design })).payload;
  } catch (e: any) {
    // Nakama returns rule errors as a Response; anything else means it is unreachable.
    if (e?.json) throw new Refused((await e.json()).message);
    throw e;
  }
}
