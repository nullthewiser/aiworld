import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { keyMay } from '../../../packages/domain/src/index.ts';
import * as commons from '../src/commons.ts';
import { handle } from '../src/handle.ts';
import { gate } from '../src/staff.ts';
import { FakeServer } from './fake.ts';

describe('what an API key may do', () => {
  it('adds a picture only when drawing was ticked', () => {
    const server = new FakeServer();
    const add = JSON.stringify({ collection: 'pictures', move: 'add', fields: { name: 'Pond', art: 'b'.repeat(100), share: 'private' } });
    const quiet = () => undefined;
    const host = (may: string) => ({
      ctx: { userId: 'u', username: 'u', env: {}, vars: { via: 'key', may } } as unknown as nkruntime.Context,
      logger: { withFields: () => ({ debug: quiet, warn: quiet, error: quiet }) } as unknown as nkruntime.Logger,
      nk: server as unknown as nkruntime.Nakama,
    });
    const as = (may: string) => handle('commons_do', host(may), add, commons.change);
    assert.throws(() => as('look'), { message: 'this API key has not been allowed to do that' });
    assert.ok(as('draw').includes('Pond'));
  });

  const call = (scopes: string[]) => ({ ...new FakeServer().call('u', undefined, true), scopes });

  it('is only what its owner ticked', () => {
    assert.doesNotThrow(() => { gate(call(['care']), 'pet_care'); });
    assert.throws(() => { gate(call(['care']), 'shop_buy'); }, /not been allowed/);
    assert.throws(() => { gate(call([]), 'me'); }, /not been allowed/);
  });
  it('is checked move by move on the market', () => {
    assert.doesNotThrow(() => { gate(call(['jobs']), 'market_do', 'apply'); });
    assert.throws(() => { gate(call(['jobs']), 'market_do', 'take'); }, /not been allowed/);
    assert.throws(() => { gate(call(['trade']), 'market_do', 'buy'); }, /not been allowed/);
  });
  it('never includes posting, hiring, accepting or paying, whatever is ticked', () => {
    const all = ['look', 'care', 'live', 'spend', 'talk', 'jobs', 'trade', 'report'];
    for (const move of ['post', 'hire', 'accept', 'pay', 'review', 'payouts']) assert.equal(keyMay(all, 'market_do', move), false, move);
    assert.equal(keyMay(['constructor', 'made-up'], 'me'), false);
  });
});
