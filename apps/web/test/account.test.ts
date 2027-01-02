import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';

const { deleteAccount, downloadData, loadBackup, saveBackup } = await import('../src/account.ts');
const { store } = await import('../src/store.ts');
type Api = typeof import('../src/api.ts');
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('your account', () => {
  const realFetch = globalThis.fetch;
  let status = 200;
  before(() => {
    const answer = () => (status === 200 ? { exportedAt: 1 } : { message: 'no' });
    globalThis.fetch = ((url: unknown) => Promise.resolve(JSON.stringify(url).includes('bff/keys') ? json([]) : json(answer(), status)));
  });
  after(() => { globalThis.fetch = realFetch; });

  it('saves a copy, and signs you out once deleted', async () => {
    status = 200;
    const saved: string[] = [];
    await downloadData('done', (name) => { saved.push(name); });
    assert.deepEqual(saved, ['my-data.json']);
    await deleteAccount('ann', 'gone');
    assert.deepEqual([store.me, store.signedOut, store.status], [undefined, true, 'gone']);
  });
  it('saves through a download link unless told otherwise', async () => {
    status = 200;
    await downloadData('done');
    assert.equal(store.status, 'done');
  });
  it('removes sign-in keys first, where there is a sign-in service', async () => {
    status = 200;
    for (const [gateway, expected] of [[true, ['k']], [false, []]] as const) {
      const removed: string[] = [];
      await deleteAccount('ann', 'gone', {
        keysHere: () => Promise.resolve(gateway),
        listKeys: () => Promise.resolve([{ id: 'k' }] as Awaited<ReturnType<Api['listKeys']>>),
        deleteKey: (id) => { removed.push(id); return Promise.resolve(); },
      });
      assert.deepEqual(removed, expected);
    }
  });
  it('saves a backup and restores one, saying how it went', async () => {
    status = 200;
    const saved: string[] = [];
    await saveBackup('kept', (name, text) => { saved.push(name, text); });
    assert.deepEqual([...saved, store.status], ['aiworld-backup.json', '{"exportedAt":1}', 'kept']);
    await loadBackup(String(saved[1]), 'back');
    assert.equal(store.status, 'back');
    status = 400;
    await loadBackup('{}', 'back');
    assert.equal(store.status, 'no');
    const real = globalThis.fetch;
    globalThis.fetch = () => Promise.reject(new Error('gone'));
    await saveBackup('kept', () => assert.fail('nothing to save'));
    globalThis.fetch = real;
    assert.equal(store.offline, true);
    store.offline = false;
  });
  it('says why when refused', async () => {
    status = 400;
    await downloadData('done');
    assert.equal(store.status, 'no');
    await deleteAccount('ann', 'gone');
    assert.equal(store.status, 'no');
  });
});
