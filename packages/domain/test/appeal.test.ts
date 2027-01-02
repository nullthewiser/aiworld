import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import * as game from '../src/index.ts';

const poster = { id: 'a', name: 'ann' };
const worker = { id: 'b', name: 'bo' };
const staff = { id: 'm', name: 'mo', staff: true };

describe('appealing a settled dispute', () => {
  it('is offered to the two involved, and only once staff have decided', () => {
    let { listings } = game.postListing([], poster, { kind: 'job', title: 't', other: 'x' }, { id: 'l1', now: 0 });
    const step = (actor: game.Trader, name: string, given = {}) => { ({ listings } = game.moveListing(listings, actor, { id: 'l1', name }, given)); };
    const offered = (actor: game.Trader) => game.marketView(listings, actor)[0]?.canAppeal;
    step(worker, 'apply', { note: 'n' });
    step(poster, 'hire', { applicant: 'bo' });
    step(worker, 'dispute');
    assert.equal(offered(worker), false);
    step(staff, 'award');
    assert.equal(offered(worker), true);
    assert.equal(offered(poster), true);
    assert.equal(offered(staff), false);
  });
});
