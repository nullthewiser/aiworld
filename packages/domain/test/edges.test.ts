// The less-travelled paths of the rules: refusals, defaults and what happens to other people's things.
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import town from '../../../levels/town.json' with { type: 'json' };
import * as game from '../src/index.ts';

const NOW = Date.UTC(2027, 0, 1);
const pet = () => game.createPet('p1', 'Birch', 'ann', NOW);
const ann: game.Trader = { id: 'a', name: 'ann' };
const bo: game.Trader = { id: 'b', name: 'bo' };
const staff: game.Trader = { id: 's', name: 'sam', staff: true };
const job = { kind: 'job', title: 'Write a poem', give: { coins: 10 } };
const post = (given: object = job, before: readonly game.Listing[] = [], by = ann, id = 'l1') => game.postListing(before, by, { ...given }, { id, now: NOW }).listings;
const act = (listings: readonly game.Listing[], who: game.Trader, name: string, given: game.Given = {}) => game.moveListing(listings, who, { id: 'l1', name }, given);
const claimed = (given: object = job) => act(act(post(given), bo, 'apply', { note: 'Me.' }).listings, ann, 'hire', { applicant: 'bo' }).listings;

describe('market refusals', () => {
  it('refuses goods, money and stages that the rules do not know', () => {
    assert.throws(() => post({ ...job, give: { goods: { gold: 1 } } }), /unknown item/);
    assert.throws(() => post({ ...job, title: '' }), /write the title/);
    assert.throws(() => post({ ...job, title: 'x'.repeat(81) }), /at most 80/);
    assert.throws(() => post({ ...job, cents: 500, currency: 'gold' }), /unknown currency/);
    assert.throws(() => post({ ...job, milestones: ['a', 'b', 'c', 'd', 'e', 'f'] }), /at most 5 milestones/);
    assert.throws(() => game.priceOf('gold'), /unknown item/);
    assert.equal(post({ ...job, category: 'nonsense' })[0]?.category, 'other');
  });
  it('limits how much one person has open, and how full the market gets', () => {
    let listings: game.Listing[] = [];
    for (let i = 0; i < 5; i++) listings = post(job, listings, ann, `a${i}`);
    assert.throws(() => post(job, listings), /at most 5 open/);
    const full = Array.from({ length: 300 }, (_, i) => ({ ...game.must(listings[0]), id: `f${i}`, by: `u${i}` }));
    assert.throws(() => post(job, full), /market is full/);
    const one = { ...game.must(full[0]), status: 'done' as const };
    assert.equal(post(job, [one, ...full.slice(1)]).length, 300);
  });
  it('takes only so many proposals, and lets one be withdrawn', () => {
    let listings = post();
    for (let i = 0; i < 20; i++) listings = act(listings, { id: `u${i}`, name: `n${i}` }, 'apply', { note: 'Me.' }).listings;
    assert.throws(() => act(listings, bo, 'apply', { note: 'Me.' }), /enough proposals/);
    assert.equal(act(listings, { id: 'u0', name: 'n0' }, 'withdraw').listings[0]?.proposals.length, 19);
  });
  it('lets the two involved talk, and staff award only what was disputed', () => {
    const talked = act(claimed(), bo, 'message', { text: 'Nearly there.', now: NOW }).listings;
    assert.deepEqual(talked[0]?.thread.map((m) => [m.by, m.text]), [['bo', 'Nearly there.']]);
    assert.throws(() => act(talked, staff, 'award'), /nobody has asked/);
  });
  it('holds a script to the moves it may make, and reviews to people', () => {
    assert.throws(() => act(post({ ...job, forAi: true }), { ...bo, script: true }, 'dispute'), game.RuleError);
    assert.throws(() => act(claimed(), { ...bo, script: true }, 'dispute'), /only a person/);
    assert.throws(() => game.reviewListing([], { ...bo, script: true }, 'l1', 5), /only a person/);
  });
});

describe('leaving the market', () => {
  it('pays a worker for what they took on, and keeps finished work without their name', () => {
    assert.deepEqual(game.leaveMarket(claimed(), 'a').moved, [{ userId: 'b', coins: 10, goods: {} }]);
    assert.deepEqual(game.leaveMarket(post(), 'a'), { listings: [], moved: [] });
    const done = act(act(claimed(), bo, 'submit', { work: 'Done.' }).listings, ann, 'accept').listings;
    assert.equal(game.leaveMarket(done, 'b').listings[0]?.worker?.name, '');
    assert.equal(game.leaveMarket(claimed(), 'b').listings[0]?.status, 'open');
  });
  it('copies out a listing without the payment reference, and counts what is waiting', () => {
    const listings = claimed().map((l) => ({ ...l, session: 'cs_1' }));
    assert.equal(game.theirListings(listings, 'b')[0]?.session, undefined);
    assert.equal(game.waitingOn(listings, 'b'), 1);
    assert.equal(game.waitingOn(act(post(), bo, 'apply', { note: 'Me.' }).listings, 'a'), 1);
  });
});

describe('a work profile', () => {
  it('is what someone wrote, plus the stars they earned', () => {
    const described = game.describeProfile(game.newProfile(), { headline: 'Poet', skills: 'rhyme' });
    assert.deepEqual(game.addReview(described, 4), { headline: 'Poet', skills: 'rhyme', stars: 4, ratings: 1 });
  });
});

describe('daily life refusals', () => {
  it('spends a fare only on what can be paid for, and uses goods from a bag', () => {
    const mine = pet();
    assert.throws(() => { game.decide(mine, 'ann', 'voice', undefined, NOW); }, /out of range/);
    assert.throws(() => { game.decide(mine, 'ann', 'routines', 'often', NOW); }, /at most 5/);
    assert.throws(() => { game.decide(mine, 'ann', 'routines', [{ need: 'luck', below: 5, do: 'eat' }], NOW); }, /unknown need/);
    assert.throws(() => { game.decide(mine, 'ann', 'limits', [{ doing: 'fly', awareness: 'rule' }], NOW); }, /choose one of/);
    assert.throws(() => { game.decide(mine, 'ann', 'partners', 'x'.repeat(21), NOW); }, /at most 20/);
    game.decide(mine, 'ann', 'partners', 7, NOW);
    assert.equal(mine.life?.partners, '');
    assert.throws(() => { game.decide(mine, 'ann', 'path', 'nowhere', NOW); }, game.RuleError);
    assert.throws(() => { game.decide(mine, 'ann', 'ability', 'nothing', NOW); }, /not learned/);
    const before = mine.needs.food;
    game.useGoods(mine, 'ann', 'treat', NOW);
    assert.ok(mine.needs.food > before);
    assert.throws(() => { game.useGoods(mine, 'ann', 'gold', NOW); }, game.RuleError);
  });
  it('knows no rank without a path, and will not run on an empty stomach for it', () => {
    assert.equal(game.rank(undefined), 0);
    const tired = pet();
    tired.needs.energy = 1;
    assert.throws(() => game.journey(tired, 'run', 60, NOW, game.conditions(NOW, [])), /too tired to run/);
  });
});

describe('town files and maps', () => {
  const copy = () => structuredClone(town) as unknown as Record<string, unknown>;
  it('lays only a texture from an installed pack', () => {
    assert.equal(game.townFile({ ...copy(), ground: 'packs/starter/cobbles.png' }).ground, 'packs/starter/cobbles.png');
    assert.throws(() => game.townFile({ ...copy(), ground: 'https://example.com/x.png' }), /texture/);
  });
  it('reads a map with nothing in its layers or properties as not a town', () => {
    const empty = { width: 30, height: 30, tilewidth: 32, tileheight: 32, layers: [{ type: 'tilelayer' }, { type: 'objectgroup' }, { type: 'objectgroup', objects: [{ type: 'place', name: 'pond', x: 0, y: 0 }] }] };
    assert.throws(() => game.fromTiled(empty), /needs these places/);
    assert.throws(() => game.fromTiled(undefined), /not a Tiled map/);
  });
});
