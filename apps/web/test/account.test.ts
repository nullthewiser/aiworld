import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';

const { deleteAccount, downloadData } = await import('../src/account.ts');
const { store } = await import('../src/store.ts');
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('your account', () => {
  const realFetch = globalThis.fetch;
  let status = 200;
  before(() => {
    globalThis.fetch = (() => Promise.resolve(json(status === 200 ? { exportedAt: 1 } : { message: 'no' }, status))) as typeof fetch;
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
  it('says why when refused', async () => {
    status = 400;
    await downloadData('done');
    assert.equal(store.status, 'no');
    await deleteAccount('ann', 'gone');
    assert.equal(store.status, 'no');
  });
});
