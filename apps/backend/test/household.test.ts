// What one call writes beyond the character it is about: a passed exam taken back, a shared build helped, a household reached.
import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'mocha';
import * as game from '../../../packages/domain/src/index.ts';
import * as admin from '../src/admin.ts';
import * as commons from '../src/commons.ts';
import * as pets from '../src/pets.ts';
import { SYSTEM, load, petWrite } from '../src/store.ts';
import { FakeServer } from './fake.ts';

let server: FakeServer, root: string, ann: string, bo: string;
const as = (id: string) => server.call(id);
/** Changes a stored character the way a long time of play would. */
const shape = (owner: string, id: string, change: (pet: game.Pet) => void) => {
  const { pet, version } = load(as(owner), id);
  change(pet);
  server.call(owner).nk.storageWrite([petWrite(pet, version)]);
};

beforeEach(() => {
  server = new FakeServer();
  [root, ann, bo] = [server.player('root'), server.player('ann'), server.player('bo')];
  server.admins.push('dev:root');
});

describe('a passed exam', () => {
  it('can be taken back by staff', () => {
    const { id } = pets.create(as(bo), { name: 'Birch' });
    shape(bo, id, (pet) => { pet.life = { ...pet.life, passed: ['apprentice', 'other'] }; });
    admin.revoke(as(root), { username: 'bo', course: 'apprentice' });
    assert.deepEqual(load(as(bo), id).pet.life?.passed, ['other']);
  });
});

describe('a character lending a hand', () => {
  it('writes the build and notes it', () => {
    commons.change(as(ann), { collection: 'projects', move: 'add', fields: { name: 'Well', what: 'flag', x: 0, z: 0 } });
    const pet = game.createPet('c1', 'Bo', bo, as(bo).now);
    Object.assign(pet, { doing: 'explore', settings: { ...pet.settings, builds: true } });
    assert.equal(commons.lend(as(bo), pet).length, 1);
    pet.doing = 'sleep';
    assert.deepEqual(commons.lend(as(bo), pet), []);
  });
});

describe('an ability that reaches the household', () => {
  it('changes the others its person looks after', () => {
    const first = pets.create(as(bo), { name: 'Birch' }).id;
    const second = pets.create(as(bo), { name: 'Ash' }).id;
    shape(bo, first, (pet) => { pet.calling = { path: 'bard', chosenDay: 0, uses: 5, readyAt: {}, used: { tune: 3 } }; pet.needs.energy = 100; });
    shape(bo, second, (pet) => { pet.needs.joy = 10; });
    pets.decide(as(bo), { petId: first, what: 'ability', value: 'chorus' });
    assert.ok(load(as(bo), second).pet.needs.joy >= 20);
  });
});

describe('any other choice', () => {
  it('writes only the character it is about', () => {
    const { id } = pets.create(as(bo), { name: 'Birch' });
    pets.decide(as(bo), { petId: id, what: 'path', value: 'warden' });
    assert.equal(load(as(bo), id).pet.calling?.path, 'warden');
  });
});

describe('what staff see of a character with no exams', () => {
  it('lists none', () => {
    pets.create(as(bo), { name: 'Birch' });
    assert.deepEqual(admin.player(as(root), { username: 'bo' }).exams, []);
  });
});

describe('totals over every character', () => {
  it('counts those that thought this week, and lists each passed exam once', () => {
    const first = pets.create(as(bo), { name: 'Birch' }).id;
    const second = pets.create(as(bo), { name: 'Ash' }).id;
    const day = game.dayOf(as(bo).now);
    shape(bo, first, (pet) => { pet.loop = [{ day, thoughts: 2, inputTokens: 3, outputTokens: 4 }]; pet.life = { ...pet.life, passed: ['apprentice'] }; });
    shape(bo, second, (pet) => { delete pet.loop; pet.life = { ...pet.life, passed: ['apprentice'] }; });
    assert.deepEqual(admin.overview(as(root)).loop, { characters: 1, thoughts: 2, tokens: 7 });
    assert.deepEqual(admin.player(as(root), { username: 'bo' }).exams, ['apprentice']);
  });
  it('is empty before anyone has a character', () => {
    assert.deepEqual(admin.overview(as(root)).loop, { characters: 0, thoughts: 0, tokens: 0 });
  });
});

describe('materials for a shared build', () => {
  const fields = { name: 'Well', what: 'fountain', x: 0, z: 0 };
  it('leave the household with the coins', () => {
    const { id } = pets.create(as(bo), { name: 'Birch' });
    server.wallets.set(bo, 100);
    assert.throws(() => commons.change(as(bo), { collection: 'projects', move: 'add', fields }), /needs 1 quartz/);
    assert.equal(server.wallets.get(bo), 100);
    shape(bo, id, (pet) => { pet.life = { ...pet.life, finds: { quartz: 2 } }; });
    commons.change(as(bo), { collection: 'projects', move: 'add', fields });
    assert.deepEqual([server.wallets.get(bo), load(as(bo), id).pet.life?.finds?.quartz], [60, 1]);
  });
});

describe('a correction by staff', () => {
  it('takes back what is still there, and shows staff the totals', () => {
    const { entries } = commons.change(as(bo), { collection: 'contributions', move: 'add', fields: { kind: 'art', body: 'A bench', amount: 40, show: 'no' } });
    const id = game.must(entries[0]).id;
    commons.change(as(root), { collection: 'contributions', move: 'verify', id });
    assert.equal(server.wallets.get(bo), 90);
    assert.deepEqual(admin.overview(as(root)).contributions, [{ kind: 'art', waiting: 0, verified: 1, coins: 40 }]);
    server.wallets.set(bo, 10);
    commons.change(as(root), { collection: 'contributions', move: 'reverse', id });
    assert.equal(server.wallets.get(bo), 0);
  });
});

describe('a new version in the library', () => {
  it('replaces the old one once staff approve it', () => {
    const fields = { kind: 'idea', name: 'Paths', body: 'Walk them' };
    const first = game.must(commons.change(as(bo), { collection: 'library', move: 'add', fields }).entries[0]).id;
    commons.change(as(root), { collection: 'library', move: 'approve', id: first });
    const second = game.must(commons.change(as(bo), { collection: 'library', move: 'add', id: first, fields }).entries[0]);
    assert.equal(second.version, 2);
    const after = commons.change(as(root), { collection: 'library', move: 'approve', id: second.id }).entries;
    assert.deepEqual(after.map((e) => e.status), ['published', 'replaced']);
  });
});

describe('seats at a place', () => {
  it('are shared by everyone and run out for the hour', () => {
    const go = (who: string) => {
      const { id } = pets.create(as(who), { name: 'Birch' });
      shape(who, id, (pet) => { pet.bornAt -= 30 * game.DAY; pet.purse = 10; });
      return () => pets.attend(as(who), { petId: id, place: 'school', offsetMinutes: (12 - new Date(as(who).now).getUTCHours()) * 60 });
    };
    const first = go(ann), second = go(bo), third = go(root);
    first();
    second();
    const seats = () => server.call(root).nk.storageRead([{ collection: 'seats', key: 'school', userId: SYSTEM }])[0];
    assert.equal((seats()?.value as unknown as game.Seats).taken, 2);
    const found = game.must(seats());
    server.call(root).nk.storageWrite([{ collection: 'seats', key: 'school', userId: SYSTEM, value: { ...found.value, taken: game.lessons.school.seats }, version: found.version }]);
    assert.throws(third, { message: /school is full/ });
  });
});
