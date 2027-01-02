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

describe('shared entries', () => {
  const rule = (name: string) => game.collection(name);
  const ann: game.Actor = { id: 'a', name: 'ann', staff: false };
  const other = (id: string, staff = false): game.Actor => ({ id, name: id, staff });
  const made = (name: string, fields: Record<string, string | number>) => game.add([], rule(name), ann, fields, { id: 'e', now: NOW });
  const act = (entries: game.Entry[], name: string, who: game.Actor, move: string, value?: string) => game.act(entries, rule(name), who, { id: 'e', name: move }, value);

  it('pays whoever claimed a job, and frees it when reopened', () => {
    let jobs = game.add([], rule('jobs'), other('s', true), { name: 'Docs', body: 'Write them.', kind: 'code', pay: 5 }, { id: 'e', now: NOW });
    jobs = act(jobs, 'jobs', ann, 'claim');
    jobs = act(jobs, 'jobs', ann, 'submit');
    jobs = act(jobs, 'jobs', other('t', true), 'reopen');
    assert.deepEqual(jobs[0]?.joined.claim, []);
    assert.deepEqual(game.payout(jobs, rule('jobs'), { id: 'e', name: 'approve' }), []);
    jobs = act(act(jobs, 'jobs', ann, 'claim'), 'jobs', ann, 'submit');
    assert.deepEqual(game.payout(jobs, rule('jobs'), { id: 'e', name: 'approve' }), [{ userId: 'a', coins: 5 }]);
  });
  it('charges nothing for a thing with no price', () => {
    assert.equal(game.costOf(rule('projects'), { what: 'castle' }), 0);
    assert.equal(game.costOf(rule('library'), {}), 0);
  });
  it('agrees a result only when two people send the same, and forgets what one of them sent', () => {
    let tasks = made('compute', { body: 'Add 1 and 1.' });
    tasks = act(tasks, 'compute', other('b'), 'result', '2');
    tasks = act(tasks, 'compute', other('c'), 'result', '3');
    assert.equal(tasks[0]?.status, 'queued');
    tasks = act(tasks, 'compute', other('d'), 'result', '2');
    assert.equal(game.look(tasks, rule('compute'), ann)[0]?.result, '2');
    assert.equal(Object.keys(game.forget(tasks, 'b')[0]?.results ?? {}).length, 2);
  });
  it('names a badge for what has been verified', () => {
    const verified = (amount: number) => made('contributions', { kind: 'code', body: 'Did it.', amount, show: 'yes' }).map((e) => ({ ...e, status: 'verified' }));
    assert.equal(game.board(verified(30), rule('contributions'))[0]?.badge, 'builder');
    assert.equal(game.board(verified(0), rule('contributions'))[0]?.badge, undefined);
  });
});

describe('one-sided conditions', () => {
  const rule = (name: string) => game.collection(name);
  const entry = (status: string, fields: Record<string, string | number> = {}): game.Entry => ({ id: 'e', by: 'a', byName: 'ann', at: NOW, status, fields, joined: {} });
  const bare = { id: 'b', name: 'bo', staff: false };

  it('copes with entries that nobody has touched', () => {
    assert.deepEqual(game.payout([entry('submitted', { pay: 'much' })], rule('jobs'), { id: 'e', name: 'approve' }), []);
    assert.deepEqual(game.payout([entry('submitted', { pay: 5 })], rule('jobs'), { id: 'e', name: 'approve' }), []);
    assert.deepEqual(game.look([entry('claimed')], rule('jobs'), bare)[0]?.moves, []);
    assert.equal(game.look([entry('done')], rule('compute'), { ...bare, id: 'a' })[0]?.result, undefined);
    assert.deepEqual(game.forget([entry('queued')], 'z')[0]?.results, {});
    assert.equal(game.act([entry('kept', { share: 'everyone' })], rule('journal'), bare, { id: 'e', name: 'report' })[0]?.status, 'kept');
  });
  it('keeps a category the rules know, and a trade needs something asked for', () => {
    assert.equal(post({ ...job, category: 'art' })[0]?.category, 'art');
    assert.throws(() => post({ kind: 'trade', title: 'Gift', give: { coins: 1 } }), /what you want/);
  });
  it('offers each side only what fits, and counts work to hand in or pay', () => {
    const handed = act(claimed(), bo, 'submit', { work: 'Done.' }).listings;
    assert.equal(game.waitingOn(handed, 'a'), 1);
    const paid = act(act(claimed({ ...job, cents: 500, currency: 'cad' }), bo, 'submit', { work: 'Done.' }).listings, ann, 'accept').listings;
    assert.equal(game.waitingOn(paid, 'a'), 1);
    const disputed = act(claimed(), bo, 'dispute').listings;
    assert.ok(game.marketView(disputed, staff)[0]?.moves.includes('award'));
    const done = act(handed, ann, 'accept').listings;
    assert.equal(game.reviewListing(done, bo, 'l1', 5).review?.userId, 'a');
    const dear = post({ kind: 'trade', title: 'Toys', give: { coins: 1 }, want: { goods: { toy: 4 } } });
    assert.throws(() => act(dear, { ...bo, script: true }, 'take'), /too large/);
  });
  it('starts counting jobs, lessons and care from nothing', () => {
    const mine = pet();
    mine.companions = [{ kind: 'otter', metAt: NOW }] as never;
    assert.equal(game.lessonsLeft({}, 'apprentice') > 0, true);
    assert.equal(game.lessonsLeft({}, 'nowhere'), 0);
    assert.ok(game.scene(mine, NOW).includes('an otter'));
    assert.equal(game.spentForToday({ ...game.defaultPace(), thoughtsPerDay: 0 }, undefined, NOW), true);
  });
  it('reads a town with a place of no colour, and refuses one with no places', () => {
    const copy = structuredClone(town) as unknown as { places: Record<string, unknown>[]; scenery: unknown };
    delete game.must(copy.places[0]).color;
    assert.equal(game.townFile(copy).places[0]?.color, '#888888');
    assert.throws(() => game.townFile({ ...copy, scenery: 'trees' }), /not a town file/);
  });
});

describe('first times', () => {
  it('settles a vote that nobody voted against, and one nobody has answered', () => {
    const journal = game.collection('compute');
    const bare: game.Entry = { id: 'e', by: 'a', byName: 'ann', at: NOW, status: 'queued', fields: {}, joined: {} };
    assert.equal(game.act([bare], journal, { id: 'b', name: 'bo', staff: false }, { id: 'e', name: 'result' }, '2')[0]?.status, 'queued');
    const hidden = game.act([{ ...bare, status: 'kept', fields: { share: 'everyone' }, joined: { report: ['c'] } }], game.collection('journal'), { id: 'b', name: 'bo', staff: false }, { id: 'e', name: 'report' });
    assert.equal(hidden[0]?.status, 'hidden');
  });
  it('counts the first lesson, job and thought', () => {
    const grown = NOW + 20 * game.DAY;
    const mine = pet();
    mine.purse = 20;
    mine.needs = { food: 80, energy: 100, joy: 80 };
    delete mine.life;
    delete mine.lessons;
    const job = Object.entries(game.game.jobs).find(([, j]) => j.stages.includes('adult'));
    game.work(mine, 'ann', job?.[0] ?? '', grown);
    assert.ok(mine.life);
    assert.equal(game.spentForToday({ ...game.defaultPace(), thoughtsPerDay: 1 }, [{ day: 0, thoughts: 5 }] as never, NOW), false);
    mine.companions = [{ kind: 'squirrel', metAt: NOW }] as never;
    assert.ok(game.scene(mine, NOW).includes('a squirrel'));
  });
});

describe('second times', () => {
  it('adds to what was already counted', () => {
    const grown = NOW + 20 * game.DAY;
    const mine = pet();
    mine.purse = 40;
    mine.needs = { food: 80, energy: 100, joy: 80 };
    const job = Object.entries(game.game.jobs).find(([, j]) => j.stages.includes('adult'))?.[0] ?? '';
    game.work(mine, 'ann', job, grown);
    mine.needs.energy = 100;
    game.work(mine, 'ann', job, grown + 2 * game.DAY);
    assert.equal(mine.life?.jobs?.[job]?.times, 2);
    assert.equal(game.spentForToday({ ...game.defaultPace(), thoughtsPerDay: 1 }, [], NOW), false);
  });
});

describe('days and gains with gaps in them', () => {
  it('counts a day with nothing thought as none, and a companion only where it helps', () => {
    const today = Math.floor(NOW / game.DAY);
    assert.equal(game.spentForToday({ ...game.defaultPace(), thoughtsPerDay: 1 }, [{ day: today }] as never, NOW), false);
    const mine = pet();
    mine.companions = [{ kind: 'otter', metAt: NOW }, { kind: 'firefly', metAt: NOW }] as never;
    for (const doing of game.DOINGS) {
      mine.needs = { food: 20, energy: 20, joy: 20 };
      game.liveOn(mine, 'ann', doing, mine.busyUntil ?? NOW);
      game.advance(mine, mine.busyUntil ?? NOW);
    }
    assert.ok(mine.needs.joy >= 20);
  });
  it('remembers a second lesson of the same kind', () => {
    const grown = NOW + 20 * game.DAY;
    const mine = pet();
    mine.purse = 100;
    for (const hour of [0, 1]) {
      mine.needs = { food: 80, energy: 100, joy: 80 };
      const at = grown + hour * game.DAY;
      game.attend(mine, 'ann', 'school', 0, at - (at % game.DAY) + 10 * game.HOUR);
    }
    assert.equal(Object.values(mine.lessons ?? {})[0], 2);
  });
});
