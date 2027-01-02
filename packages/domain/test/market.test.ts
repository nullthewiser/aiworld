import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { leaveMarket, marketView, moveListing, postListing, reviewListing, type Listing, type Trader } from '../src/index.ts';

const ann: Trader = { id: 'a', name: 'ann' };
const bo: Trader = { id: 'b', name: 'bo' };
const made = { id: 'l1', now: 1 };
const job = { kind: 'job', title: 'Write a poem', give: { coins: 10 }, forAi: true };
const posted = (given: object = job) => postListing([], ann, { ...given }, made).listings;
const step = (listings: Listing[], who: Trader, name: string, more = {}) => moveListing(listings, who, { id: 'l1', name }, more);
const hired = (listings: Listing[]) => step(step(listings, bo, 'apply', { note: 'I can.' }).listings, ann, 'hire', { applicant: 'bo' }).listings;

describe('the market', () => {
  it('holds what is offered until the work is accepted, then gives it to the worker', () => {
    const first = postListing([], ann, job, made);
    assert.deepEqual(first.moved, [{ userId: 'a', coins: -10, goods: {} }]);
    const handed = step(hired(first.listings), bo, 'submit', { work: 'Roses are red.' }).listings;
    assert.deepEqual(step(handed, ann, 'accept').moved, [{ userId: 'b', coins: 10, goods: {} }]);
  });
  it('gives it back when cancelled, once only', () => {
    const gone = step(posted(), ann, 'cancel');
    assert.deepEqual(gone.moved, [{ userId: 'a', coins: 10, goods: {} }]);
    assert.throws(() => step(gone.listings, ann, 'cancel'), /cannot/);
  });
  it('lets nobody act for another', () => {
    assert.throws(() => step(posted(), ann, 'apply'), /cannot/);
    assert.throws(() => step(posted(), bo, 'cancel'), /cannot/);
    assert.throws(() => step(posted(), bo, 'remove'), /cannot/);
  });
  it('swaps both sides of a trade at once', () => {
    const offered = posted({ kind: 'trade', title: 'Toy for coins', give: { goods: { toy: 1 } }, want: { coins: 20 } });
    assert.deepEqual(step(offered, bo, 'take').moved, [
      { userId: 'b', coins: -20, goods: {} }, { userId: 'b', coins: 0, goods: { toy: 1 } }, { userId: 'a', coins: 20, goods: {} },
    ]);
  });
  it('waits for the money before releasing a paid job', () => {
    const paid = posted({ ...job, cents: 500, currency: 'cad' });
    const handed = step(hired(paid), bo, 'submit', { work: 'Done.' }).listings;
    const accepted = step(handed, ann, 'accept');
    assert.equal(accepted.listings[0]?.status, 'payment');
    assert.deepEqual(accepted.moved, []);
  });
  it('holds a script to AI jobs and small trades', () => {
    const key: Trader = { ...bo, script: true };
    assert.throws(() => step(posted({ ...job, forAi: false }), key, 'apply'), /for a person/);
    assert.throws(() => postListing([], key, job, made), /only a person/);
    const dear = posted({ kind: 'trade', title: 'Dear', give: { coins: 1 }, want: { coins: 400 } });
    assert.throws(() => step(dear, key, 'take'), /too large/);
  });
  it('refuses negative, huge and hidden contact details', () => {
    assert.throws(() => posted({ ...job, give: { coins: -5 } }), /coins/);
    assert.throws(() => posted({ ...job, give: { coins: 10_000 } }), /coins/);
    assert.throws(() => posted({ ...job, details: 'write to me at ann@example.com' }), /contact/);
    assert.throws(() => posted({ ...job, give: {} }), /offer something/);
  });
  it('shows handed-in work only to the two involved', () => {
    const handed = step(hired(posted()), bo, 'submit', { work: 'Secret.' }).listings;
    assert.equal(marketView(handed, { id: 'c', name: 'cy' }).length, 0);
    assert.equal(marketView(handed, ann)[0]?.work, 'Secret.');
  });
  it('opens a job again when its worker leaves', () => {
    const taken = hired(posted());
    assert.equal(leaveMarket(taken, 'b').listings[0]?.status, 'open');
  });
});

describe('hiring and reviews', () => {
  it('lets only the poster choose, from those who applied', () => {
    const applied = step(posted(), bo, 'apply', { note: 'Me.' }).listings;
    assert.throws(() => step(applied, bo, 'hire', { applicant: 'bo' }), /cannot/);
    assert.throws(() => step(applied, ann, 'hire', { applicant: 'cy' }), /proposal/);
    assert.equal(marketView(applied, { id: 'c', name: 'cy' })[0]?.proposals.length, 0);
  });
  it('takes one review from each side of a finished job', () => {
    const done = step(step(hired(posted()), bo, 'submit', { work: 'Done.' }).listings, ann, 'accept').listings;
    const rated = reviewListing(done, ann, 'l1', 5);
    assert.deepEqual(rated.review, { userId: 'b', stars: 5 });
    assert.throws(() => reviewListing(rated.listings, ann, 'l1', 1), /cannot/);
    assert.throws(() => reviewListing(done, { id: 'c', name: 'cy' }, 'l1', 5), /cannot/);
  });
  it('lets staff settle a dispute, but not one of their own', () => {
    const disputed = step(hired(posted()), bo, 'dispute').listings;
    assert.throws(() => step(disputed, ann, 'decline'), /cannot/);
    assert.throws(() => step(disputed, { ...ann, staff: true }, 'award'), /cannot/);
    assert.deepEqual(step(disputed, { id: 's', name: 'sam', staff: true }, 'award').moved, [{ userId: 'b', coins: 10, goods: {} }]);
  });
});

describe('jobs paid by the hour', () => {
  const byHour = { ...job, give: { coins: 40 }, hours: 8 };
  it('pays for the hours claimed and gives the rest back', () => {
    const handed = step(hired(posted(byHour)), bo, 'submit', { work: 'Done.', hours: 2 }).listings;
    assert.deepEqual(step(handed, ann, 'accept').moved, [{ userId: 'b', coins: 10, goods: {} }, { userId: 'a', coins: 30, goods: {} }]);
  });
  it('refuses more hours than agreed, or a claim without any', () => {
    assert.throws(() => step(hired(posted(byHour)), bo, 'submit', { work: 'Done.', hours: 9 }), /hours worked/);
    assert.throws(() => step(hired(posted(byHour)), bo, 'submit', { work: 'Done.' }), /hours worked/);
  });
  it('is paid in coins only', () => {
    assert.throws(() => posted({ ...byHour, give: { coins: 40, goods: { toy: 1 } } }), /coins only/);
    assert.throws(() => posted({ ...byHour, milestones: ['one'] }), /coins only/);
  });
});

describe('milestones', () => {
  it('pay a share for each accepted stage, and the rest with the last', () => {
    let listings = hired(posted({ ...job, milestones: ['Draft', 'Final', 'Polish'] }));
    const paid: number[] = [];
    for (let stage = 0; stage < 3; stage++) {
      listings = step(listings, bo, 'submit', { work: 'Here.' }).listings;
      const accepted = step(listings, ann, 'accept');
      listings = accepted.listings;
      paid.push(accepted.moved[0]?.coins ?? 0);
    }
    assert.deepEqual(paid, [3, 3, 4]);
    assert.equal(listings[0]?.status, 'done');
  });
  it('are not offered for real money', () => {
    assert.throws(() => posted({ ...job, cents: 500, currency: 'cad', milestones: ['a'] }), /milestones/);
  });
});
