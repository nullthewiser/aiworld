// Talks to Nakama. Device sign-in for now; social providers need their own keys.
import { Client } from '@heroiclabs/nakama-js';
import type { Design } from '@creature/domain';

const client = new Client(import.meta.env.VITE_NAKAMA_KEY || 'defaultkey', import.meta.env.VITE_NAKAMA_HOST || location.hostname || '127.0.0.1', import.meta.env.VITE_NAKAMA_PORT || '7350', import.meta.env.VITE_NAKAMA_SSL === 'true');

export async function createPet(name: string, design: Design) {
  let id = localStorage.getItem('device');
  if (!id) localStorage.setItem('device', (id = crypto.randomUUID()));
  const session = await client.authenticateDevice(id, true);
  return (await client.rpc(session, 'pet_create', { name, design })).payload;
}
