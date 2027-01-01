// What the signed-in player has, shared by every screen.
import { reactive } from 'vue';
import type { Me, Rpc } from '@creature/domain';
import { call, Refused, SignInNeeded } from './api.ts';

export const store = reactive({ me: undefined as Me | undefined, status: '', signedOut: false, offline: false, local: false });

export function explain(e: unknown): void {
  if (e instanceof SignInNeeded) store.signedOut = true;
  else if (e instanceof Refused) store.status = e.message;
  else store.offline = true;
}

export async function refresh(): Promise<void> {
  try {
    store.me = await call('me', {});
    store.signedOut = store.offline = false;
  } catch (e) {
    explain(e);
  }
}

/** Does one thing, then reloads. Returns the answer, or nothing when it was refused. */
export async function act<K extends keyof Rpc>(id: K, input: Rpc[K]['in'], done = ''): Promise<Rpc[K]['out'] | undefined> {
  store.status = '';
  try {
    const out = await call(id, input);
    await refresh();
    store.status = done;
    return out;
  } catch (e) {
    explain(e);
    return undefined;
  }
}
