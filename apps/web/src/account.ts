// Saving a copy of your data and deleting the account.
import * as api from './api.ts';
import { explain, refresh, store } from './store.ts';

export type Save = (name: string, text: string) => void;

const save: Save = (name, text) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
};

export async function downloadData(done: string, to: Save = save): Promise<void> {
  store.status = '';
  try {
    to('my-data.json', JSON.stringify(await api.call('account_export', {}), null, 2));
    store.status = done;
  } catch (e) {
    explain(e);
  }
}

// Keys live with the sign-in service, so they are removed first, while we are still signed in.
type Keys = Pick<typeof api, 'keysHere' | 'listKeys' | 'deleteKey'>;

async function removeKeys(keys: Keys): Promise<void> {
  if (!await keys.keysHere()) return;
  for (const key of await keys.listKeys()) await keys.deleteKey(key.id);
}

// Nothing is reloaded afterwards: asking who we are again would make a new account.
export async function deleteAccount(confirm: string, done: string, keys: Keys = api): Promise<void> {
  store.status = '';
  try {
    await removeKeys(keys);
    await api.call('account_delete', { confirm });
    await api.signOut();
    store.me = undefined;
    store.signedOut = true;
    store.status = done;
  } catch (e) {
    explain(e);
  }
}

// The whole game on this computer, to keep safe or move to another one.
export async function saveBackup(done: string, to: Save = save): Promise<void> {
  store.status = '';
  try {
    to('aiworld-backup.json', await api.takeBackup());
    store.status = done;
  } catch (e) {
    explain(e);
  }
}

export async function loadBackup(text: string, done: string): Promise<void> {
  store.status = '';
  try {
    await api.restoreBackup(text);
    await refresh();
    store.status = done;
  } catch (e) {
    explain(e);
  }
}
