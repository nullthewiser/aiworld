// Many random histories, checked for the things that must always be true.
import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import { describe, it } from 'mocha';
import * as game from '../src/index.ts';

const people = [{ id: 'a', name: 'ann' }, { id: 'b', name: 'bo' }, { id: 'm', name: 'mo', staff: true }];
const NAMES = ['apply', 'withdraw', 'hire', 'submit', 'drop', 'decline', 'accept', 'paid', 'cancel', 'remove', 'message', 'dispute', 'award', 'take'];
const coins = fc.record({ coins: fc.integer({ min: 0, max: 20 }) });
const step = fc.record({
  who: fc.constantFrom(...people), name: fc.constantFrom('post', ...NAMES), at: fc.nat(3),
  kind: fc.constantFrom('job', 'trade'), give: coins, want: coins, applicant: fc.constantFrom('ann', 'bo', 'mo'),
});

describe('whatever people do in the market', () => {
  it('never makes or loses a coin', async () => {
    await fc.assert(fc.property(fc.array(step, { maxLength: 60 }), (history) => {
      let listings: game.Listing[] = [];
      const held: Record<string, number> = {};
      history.forEach((s, n) => {
        try {
          const changed = s.name === 'post'
            ? game.postListing(listings, s.who, { kind: s.kind, title: 't', give: s.give, want: s.want, other: 'x' }, { id: String(n), now: n })
            : game.moveListing(listings, s.who, { id: listings[s.at]?.id ?? '', name: s.name }, { note: 'n', work: 'w', text: 't', applicant: s.applicant });
          listings = changed.listings;
          for (const t of changed.moved) held[t.userId] = (held[t.userId] ?? 0) + t.coins;
        } catch (e) {
          if (!(e instanceof game.RuleError)) throw e;
        }
      });
      const wallets = Object.values(held).reduce((sum, n) => sum + n, 0);
      const escrow = listings.filter((l) => l.status !== 'done' && l.status !== 'cancelled').reduce((sum, l) => sum + l.give.coins, 0);
      assert.equal(wallets + escrow, 0);
    }));
  });
});

describe('whatever people type', () => {
  it('comes out trimmed to size, without throwing', async () => {
    await fc.assert(fc.property(fc.anything(), (input) => {
      assert.ok(game.screen(input).text.length <= 2000);
    }));
  });
});
