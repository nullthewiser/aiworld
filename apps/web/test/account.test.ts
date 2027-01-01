import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';

const { deleteAccount, downloadData } = await import('../src/account.ts');
const { store } = await import('../src/store.ts');
type Api = typeof import('../src/api.ts');
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('your account', () => {
  const realFetch = globalThis.fetch;
  let status = 200;
  before(() => {
    globalThis.fetch = ((url: unknown) => Promise.resolve(JSON.stringify(url).includes('bff/keys') ? json([])
      : json(status === 200 ? { exportedAt: 1 } : { message: 'no' }, status)));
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
        hasGateway: () => Promise.resolve(gateway),
        listKeys: () => Promise.resolve([{ id: 'k' }] as Awaited<ReturnType<Api['listKeys']>>),
        deleteKey: (id) => { removed.push(id); return Promise.resolve(); },
      });
      assert.deepEqual(removed, expected);
    }
  });
  it('says why when refused', async () => {
    status = 400;
    await downloadData('done');
    assert.equal(store.status, 'no');
    await deleteAccount('ann', 'gone');
    assert.equal(store.status, 'no');
  });
});
