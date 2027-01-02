// The market end to end through the real game module, with an in-memory server.
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { createGame } from '../src/game.ts';
import { LocalNakama } from '../src/nk.ts';

interface View { coins: number; bag: Record<string, number>; listings: { id: string; status: string }[] }

describe('market on the server', () => {
  const nk = new LocalNakama(() => ({ code: 503, body: '' }));
  const game = createGame(nk, {});
  const call = (name: string, input: object = {}) => JSON.parse(game.call(name, input)) as View;

  it('takes offered coins at once and returns them on cancel', () => {
    const before = call('market_list').coins;
    const post = { move: 'post', fields: { kind: 'job', title: 'Sweep', give: { coins: 10 } } };
    const after = call('market_do', post);
    assert.equal(after.coins, before - 10);
    assert.equal(call('market_do', { move: 'cancel', id: after.listings[0]?.id }).coins, before);
  });
  it('changes nothing when the poster cannot afford the offer', () => {
    const before = call('market_list');
    assert.throws(() => call('market_do', { move: 'post', fields: { kind: 'job', title: 'Big', give: { coins: 500 } } }), /enough/);
    assert.deepEqual(call('market_list').listings, before.listings);
    assert.equal(call('market_list').coins, before.coins);
  });
  it('buys into the bag and will not offer goods that are not there', () => {
    assert.equal(call('market_do', { move: 'buy', item: 'treat' }).bag.treat, 1);
    assert.throws(() => call('market_do', { move: 'post', fields: { kind: 'job', title: 'Two', give: { goods: { treat: 2 } } } }), /bag/);
    assert.equal(call('market_list').bag.treat, 1);
  });
  it('keeps everything when a deletion is refused', () => {
    call('market_do', { move: 'post', fields: { kind: 'job', title: 'Stays', give: { coins: 1 } } });
    assert.throws(() => call('account_delete', { confirm: 'someone-else' }), /friend code|no such user/);
    assert.ok(call('market_list').listings.some((l) => l.status === 'open'));
  });
  it('refuses real money until it is set up', () => {
    assert.throws(() => call('market_do', { move: 'post', fields: { kind: 'job', title: 'Paid', cents: 500, currency: 'cad' } }), /not set up/);
  });
});

describe('building costs on the server', () => {
  const nk = new LocalNakama(() => ({ code: 503, body: '' }));
  const game = createGame(nk, {});
  const call = (name: string, input: object = {}) => JSON.parse(game.call(name, input)) as View & { entries: object[] };
  const build = (what: string) => call('commons_do', { collection: 'projects', move: 'add', fields: { name: 'x', what, x: 0, z: 0 } });

  it('takes the price as the project appears', () => {
    const before = call('market_list').coins;
    assert.equal(build('flag').entries.length, 1);
    assert.equal(call('market_list').coins, before - 5);
  });
  it('adds nothing when the coins are not there', () => {
    for (let left = call('market_list').coins; left > 0; left -= 20) call('market_do', { move: 'post', fields: { kind: 'job', title: 'Hold', give: { coins: Math.min(20, left) } } });
    assert.throws(() => build('flag'), /enough/);
    assert.equal(call('commons_list', { collection: 'projects' }).entries.length, 1);
  });
});

describe('coins earned from staff-checked work', () => {
  const nk = new LocalNakama(() => ({ code: 503, body: '' }));
  const game = createGame(nk, {});
  const call = (name: string, input: object = {}) => JSON.parse(game.call(name, input)) as View & { entries: { id: string }[] };

  it('pays nobody for merely offering it, and never the person checking their own', () => {
    const before = call('market_list').coins;
    const added = call('commons_do', { collection: 'contributions', move: 'add', fields: { kind: 'art', body: 'A bench', amount: 5, show: 'yes' } });
    assert.throws(() => call('commons_do', { collection: 'contributions', move: 'verify', id: added.entries[0]?.id }), /not yours/);
    assert.equal(call('market_list').coins, before);
  });
});
