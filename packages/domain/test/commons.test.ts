import assert from 'node:assert/strict';
import * as game from '../src/index.ts';

const ann = { id: 'a', name: 'ann', staff: false };
const bo = { id: 'b', name: 'bo', staff: false };
const cy = { id: 'c', name: 'cy', staff: false };
const mod = { id: 'm', name: 'mo', staff: true };
const of = (id: string) => game.collection(id);
const make = (id: string, who: game.Actor, fields: Record<string, unknown>, before: game.Entry[] = []) => game.add(before, of(id), who, fields, { id: `e${before.length}`, now: 0 });
const move = (list: game.Entry[], id: string, who: game.Actor, name: string, value?: string) => game.act(list, of(id), who, { id: 'e0', name }, value);
const status = (list: game.Entry[]) => list[0]?.status;

describe('shared records', () => {
  it('publish only after another person approves', () => {
    const list = make('library', ann, { kind: 'skill', name: 'Fishing', body: 'Sit still' });
    assert.equal(game.look(list, of('library'), bo).length, 0);
    assert.throws(() => move(list, 'library', bo, 'approve'), /no such entry/);
    move(list, 'library', mod, 'approve');
    assert.deepEqual(game.look(list, of('library'), bo, 'fish')[0]?.moves, ['use']);
    move(list, 'library', bo, 'use');
    assert.throws(() => move(list, 'library', bo, 'use'), /not yours/);
    assert.equal(game.look(list, of('library'), bo, 'zzz').length, 0);
  });
  it('lets staff post jobs, one person take and hand in, and staff approve', () => {
    assert.throws(() => make('jobs', ann, {}), /only staff/);
    const list = make('jobs', mod, { name: 'Translate', body: 'A page', kind: 'translation', pay: 5 });
    move(list, 'jobs', ann, 'claim');
    assert.throws(() => move(list, 'jobs', bo, 'submit'), /not yours/);
    move(list, 'jobs', ann, 'submit');
    move(list, 'jobs', { ...ann, id: 'm2', staff: true }, 'approve');
    assert.equal(status(list), 'done');
  });
  it('passes a rule by majority, one vote each', () => {
    const list = make('votes', ann, { name: 'Quiet nights', body: 'No fireworks' });
    move(list, 'votes', ann, 'yes');
    assert.throws(() => move(list, 'votes', ann, 'no'), /not yours/);
    move(list, 'votes', bo, 'yes');
    move(list, 'votes', cy, 'yes');
    assert.equal(status(list), 'accepted');
  });
  it('keeps private things private', () => {
    const journal = make('journal', ann, { name: 'Day', body: 'Quiet', share: 'private' });
    assert.equal(game.look(journal, of('journal'), mod).length, 0);
    const post = make('messages', ann, { to: 'bo', body: 'hi' });
    assert.deepEqual([bo, cy, mod].map((who) => game.look(post, of('messages'), who).length), [1, 0, 0]);
    move(post, 'messages', bo, 'read');
  });
});

describe('shared work and safety', () => {
  it('accepts a result only when two others agree', () => {
    const list = make('compute', ann, { body: 'two plus two' });
    move(list, 'compute', bo, 'result', '4');
    move(list, 'compute', cy, 'result', '5');
    assert.equal(status(list), 'queued');
    move(list, 'compute', mod, 'result', '4');
    assert.equal(game.look(list, of('compute'), ann)[0]?.result, '4');
    assert.equal(game.look(list, of('compute'), bo)[0]?.result, undefined);
  });
  it('adds up verified help for those who want to be seen', () => {
    let list = make('contributions', ann, { kind: 'art', body: 'A bench', amount: 3, show: 'yes' });
    list = make('contributions', bo, { kind: 'code', body: 'A fix', amount: 9, show: 'no' }, list);
    move(list, 'contributions', mod, 'verify');
    game.act(list, of('contributions'), mod, { id: 'e1', name: 'verify' });
    assert.deepEqual(game.board(list, of('contributions')), [{ name: 'ann', total: 3, badge: 'helper' }]);
    assert.deepEqual(game.board(list, of('library')), []);
  });
  it('refuses unkind words, contact details, bad fields and too many', () => {
    const write = (body: unknown) => make('appeals', ann, { body });
    for (const body of ['kys', 'call 204-555-0199', '', 'x'.repeat(3000)]) assert.throws(() => write(body), game.RuleError);
    assert.throws(() => make('projects', ann, { name: 'x', what: 'castle', x: 0, z: 0 }), /choose/);
    assert.throws(() => make('projects', ann, { name: 'x', what: 'flag', x: 99, z: 0 }), /from -14/);
    const two = make('appeals', ann, { body: 'b' }, write('a'));
    assert.throws(() => make('appeals', ann, { body: 'c' }, two), /enough for today/);
  });
  it('gives people their own entries and forgets them on request', () => {
    const list = make('compute', ann, { body: 'task' });
    move(list, 'compute', bo, 'result', 'x');
    assert.equal(game.theirs(list, 'a').length, 1);
    assert.deepEqual(game.forget(list, 'b')[0]?.results, {});
    assert.deepEqual(game.forget(list, 'a'), []);
  });
});

describe('what others may do with a shared thing', () => {
  const rule = game.collection('library');
  const add = (fields: Record<string, unknown>) => game.add([], rule, { id: 'u', name: 'ann', staff: false }, { kind: 'town', name: 'Fen', body: 'Reeds', ...fields }, { id: '1', now: 0 })[0]?.fields.licence;
  it('is free to use unless the maker says otherwise, and only a listed licence is taken', () => {
    assert.equal(add({}), 'CC0-1.0');
    assert.equal(add({ licence: 'MIT' }), 'MIT');
    assert.throws(() => add({ licence: 'all rights reserved' }), /choose/);
  });
});

describe('a character lending a hand', () => {
  const rule = game.collection('projects');
  const now = Date.UTC(2027, 0, 1);
  const build = () => game.add([], rule, ann, { name: 'Well', what: 'fountain', x: 0, z: 0 }, { id: 'p1', now });
  const helper = (userId: string) => {
    const pet = game.createPet('c-' + userId, 'Bo', userId, now);
    return Object.assign(pet, { doing: 'explore', settings: { ...pet.settings, builds: true } });
  };
  it('counts once for its household, costs energy and happens once a day', () => {
    const entries = build(), pet = helper('b');
    const energy = pet.needs.energy;
    assert.equal(game.lendHand(entries, rule, pet, now)?.id, 'p1');
    assert.equal(pet.needs.energy, energy - 5);
    assert.equal(game.lendHand(entries, rule, pet, now), undefined);
    assert.throws(() => game.act(entries, rule, { id: 'b', name: 'bo', staff: false }, { id: 'p1', name: 'help' }), /not yours/);
    assert.equal(game.lendHand(entries, rule, helper('b'), now), undefined);
    assert.equal(game.lendHand(entries, rule, helper('c'), now)?.status, 'built');
  });
  it('is off until allowed, and never for their own build', () => {
    const shy = helper('b');
    shy.settings.builds = false;
    assert.equal(game.lendHand(build(), rule, shy, now), undefined);
    assert.equal(game.lendHand(build(), rule, helper('a'), now), undefined);
  });
});

describe('giving back', () => {
  const rule = game.collection('gifts');
  const give = (entries: game.Entry[], name: string, amount: string, show: string) =>
    game.add(entries, rule, { id: name, name, staff: false }, { amount, show }, { id: name + amount, now: 0 });
  it('costs what is given and counts on the board only for those who want to be shown', () => {
    assert.equal(game.costOf(rule, { amount: '20' }), 20);
    const entries = give(give(give([], 'ann', '20', 'yes'), 'ann', '5', 'yes'), 'bo', '50', 'no');
    assert.deepEqual(game.board(entries, rule), [{ name: 'ann', total: 25, badge: 'builder' }]);
  });
});

describe('materials and build time', () => {
  const rule = game.collection('projects');
  const now = Date.UTC(2027, 0, 1);
  const owner = (id: string) => ({ id, name: id, staff: false });
  const carrying = (id: string, finds: Record<string, number>) => ({ ...game.createPet(id, 'Bo', 'ann', now), life: { finds } }) as game.Pet;

  it('asks for what each choice takes', () => {
    assert.deepEqual(game.findsFor(rule, { what: 'house' }), { driftwood: 2 });
    assert.deepEqual([game.findsFor(rule, { what: 'flag' }), game.findsFor(game.collection('library'), {})], [{}, {}]);
  });
  it('takes it from the household, and nothing when there is not enough', () => {
    const a = carrying('a', { driftwood: 1 }), b = carrying('b', {}), c = carrying('c', { driftwood: 3 });
    assert.throws(() => game.takeFinds([a, b], { driftwood: 2 }), { message: 'this needs 2 driftwood from beyond the town' });
    assert.equal(a.life?.finds?.driftwood, 1);
    assert.deepEqual(game.takeFinds([a, b, c], { driftwood: 2 }).map((p) => p.id), ['a', 'c']);
    assert.deepEqual([a, c].map((p) => p.life?.finds?.driftwood), [0, 2]);
  });
  it('shows as finishing until its hours have passed', () => {
    const entries = game.add([], rule, owner('ann'), { name: 'Home', what: 'house', x: 0, z: 0 }, { id: 'p1', now });
    for (const id of ['b', 'c']) game.act(entries, rule, owner(id), { id: 'p1', name: 'help', now });
    const seenAt = (at: number) => game.look(entries, rule, owner('ann'), '', at)[0];
    assert.deepEqual([seenAt(now)?.status, seenAt(now)?.readyAt], ['finishing', now + 24 * 3_600_000]);
    assert.deepEqual([seenAt(now + 24 * 3_600_000)?.status, seenAt(now + 24 * 3_600_000)?.readyAt], ['built', undefined]);
  });
});

describe('correcting a reward and counting what was given', () => {
  const rule = game.collection('contributions');
  const now = Date.UTC(2027, 0, 1);
  const staff = { id: 's', name: 'sam', staff: true };
  const given = () => game.add([], rule, { id: 'a', name: 'ann', staff: false }, { kind: 'art', body: 'A bench', amount: 80, show: 'yes' }, { id: 'c1', now });

  it('takes the coins back and drops it from the totals', () => {
    const entries = game.act(given(), rule, staff, { id: 'c1', name: 'verify' });
    assert.deepEqual(game.contributed(entries), [{ kind: 'art', waiting: 0, verified: 1, coins: 50 }]);
    game.act(entries, rule, staff, { id: 'c1', name: 'reverse' });
    assert.deepEqual(game.payout(entries, rule, { id: 'c1', name: 'reverse' }), [{ userId: 'a', coins: -50 }]);
    assert.deepEqual([game.contributed(entries), game.board(entries, rule)], [[{ kind: 'art', waiting: 0, verified: 0, coins: 0 }], []]);
  });
  it('counts what waits', () => {
    assert.deepEqual(game.contributed(given()), [{ kind: 'art', waiting: 1, verified: 0, coins: 0 }]);
  });
});

describe('a town file offered to the library', () => {
  const rule = game.collection('library');
  const offer = (kind: string, body: string) => game.add([], rule, { id: 'u', name: 'ann', staff: false }, { kind, name: 'Fen', body }, { id: '1', now: 0 });
  it('is checked before it is taken', () => {
    assert.throws(() => offer('town', '{oops'), { message: 'this is not a town file' });
    assert.throws(() => offer('town', '{"places": 3}'), { message: 'this is not a town file' });
    assert.equal(offer('town', 'Reeds by the water').length, 1);
    assert.equal(offer('idea', '{oops').length, 1);
  });
});

describe('versions of a library entry', () => {
  const rule = game.collection('library');
  const now = Date.UTC(2027, 0, 1);
  const ann = { id: 'a', name: 'ann', staff: false }, staff = { id: 's', name: 'sam', staff: true };
  const fields = { kind: 'idea', name: 'Paths', body: 'Walk them' };
  const published = () => {
    const entries = game.add([], rule, ann, fields, { id: 'v1', now });
    return game.act(entries, rule, staff, { id: 'v1', name: 'approve' });
  };

  it('takes over once approved', () => {
    const entries = game.add(published(), rule, ann, fields, { id: 'v2', now, replaces: 'v1' });
    assert.deepEqual(entries.map((e) => [e.status, e.version]), [['published', undefined], ['waiting', 2]]);
    game.act(entries, rule, staff, { id: 'v2', name: 'approve' });
    assert.deepEqual(entries.map((e) => e.status), ['replaced', 'published']);
    assert.deepEqual(game.look(entries, rule, staff).map((e) => e.version), [2, undefined]);
    assert.equal(game.add(entries, rule, ann, fields, { id: 'v3', now, replaces: 'v2' }).at(-1)?.version, 3);
  });
  it('leaves the old one when refused', () => {
    const entries = game.add(published(), rule, ann, fields, { id: 'v2', now, replaces: 'v1' });
    game.act(entries, rule, staff, { id: 'v2', name: 'refuse' });
    assert.equal(entries[0]?.status, 'published');
  });
  it('is only of your own published entry, and of the same kind', () => {
    const bo = { id: 'b', name: 'bo', staff: false };
    assert.throws(() => game.add(published(), rule, bo, fields, { id: 'x', now, replaces: 'v1' }), /of yours/);
    assert.throws(() => game.add(published(), rule, ann, fields, { id: 'x', now, replaces: 'none' }), /of yours/);
    assert.throws(() => game.add(published(), rule, ann, { ...fields, kind: 'poem' }, { id: 'x', now, replaces: 'v1' }), { message: 'a new version keeps its kind' });
    assert.throws(() => game.add(game.add([], rule, ann, fields, { id: 'v1', now }), rule, ann, fields, { id: 'x', now, replaces: 'v1' }), /of yours/);
    assert.throws(() => game.add([], game.collection('projects'), ann, { name: 'W', what: 'flag', x: 0, z: 0 }, { id: 'x', now, replaces: 'v1' }), /of yours/);
  });
});
