// The two places a mind can live: a simulation with the server's own rules, or a real server by API key.
import { advance, createPet, liveOn, stage, retired } from '../../domain/src/index.ts';
import type { PetView } from '../../domain/src/protocol.ts';
import type { Clock, Observation, World } from './mind.ts';

export function simulatedWorld(clock: Clock): World {
  const owner = 'sim';
  const pet = createPet('sim-pet', 'Willow', owner, clock.now());
  return {
    observe() {
      advance(pet, clock.now());
      return Promise.resolve({ name: pet.name, species: pet.species, stage: stage(pet, clock.now()), needs: { ...pet.needs }, busyUntil: pet.busyUntil ?? 0, retired: retired(pet, clock.now()), at: pet.at, pace: pet.pace });
    },
    act(doing) {
      liveOn(pet, owner, doing, clock.now());
      return Promise.resolve({ busyUntil: Number(pet.busyUntil) });
    },
  };
}

export interface KeyLogin { url: string; id: string; secret: string; petId?: string; fetch?: typeof fetch }

/** Signed-in calls to a server with an API key. */
export function keySession(login: KeyLogin) {
  const send = login.fetch ?? fetch;
  let token = '';

  async function signIn() {
    const res = await send(`${login.url}/auth/connect/token`, {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: login.id, client_secret: login.secret }),
    });
    if (!res.ok) throw new Error(`the API key was not accepted (${res.status})`);
    token = ((await res.json()) as { access_token: string }).access_token;
  }
  async function rpc<T>(name: string, input: object, again = true): Promise<T> {
    if (!token) await signIn();
    const res = await send(`${login.url}/api/rpc/${name}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
    // Tokens are short-lived: sign in once more before giving up.
    if (res.status === 401 && again) { token = ''; return rpc(name, input, false); }
    if (!res.ok) throw new Error(`${name} was refused (${res.status})`);
    return (await res.json()) as T;
  }
  return rpc;
}

export function serverWorld(login: KeyLogin): World {
  const rpc = keySession(login);
  let petId = login.petId ?? '';

  const observation = (pet: PetView): Observation => {
    if (!pet.needs) throw new Error('only a guardian can run a character');
    return { name: pet.name, species: pet.species, stage: pet.stage, manners: pet.manners, leaning: pet.leaning, needs: pet.needs, busyUntil: pet.busyUntil ?? 0, retired: pet.retired, at: pet.at, pace: pet.pace, loop: pet.loop, familiar: pet.familiar, routine: pet.routine as Observation['routine'], told: pet.told, heard: pet.heard, nearby: pet.nearby };
  };

  return {
    async observe() {
      petId ||= (await rpc<{ pets: PetView[] }>('me', {})).pets[0]?.id ?? '';
      if (!petId) throw new Error('create a character first');
      return observation(await rpc<PetView>('pet_get', { petId }));
    },
    async act(doing, used) {
      const report = used && { inputTokens: used.inputTokens, outputTokens: used.outputTokens, ...(used.provider === 'harness' ? { harness: 'own' } : {}) };
      return { busyUntil: (await rpc<PetView>('pet_live', { petId, doing, used: report })).busyUntil ?? 0 };
    },
  };
}
