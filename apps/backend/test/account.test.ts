import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'mocha';
import { erase, exportData } from '../src/account.ts';
import * as ai from '../src/ai.ts';
import * as family from '../src/family.ts';
import * as pets from '../src/pets.ts';
import * as social from '../src/social.ts';
import { record } from '../src/staff.ts';
import { load, petWrite } from '../src/store.ts';
import { FakeServer } from './fake.ts';

let server: FakeServer, ann: string, bo: string, id: string;
const a = () => server.call(ann);
const b = () => server.call(bo);
const befriend = () => {
  social.addFriend(a(), { username: 'bo' });
  social.addFriend(b(), { username: 'ann' });
};
const invite = () => {
  befriend();
  family.invite(a(), { petId: id, username: 'bo', share: 0.4, arrangement: 'co-parents' });
};

beforeEach(() => {
  server = new FakeServer();
  server.env.AI_KEY_SECRET = 'x'.repeat(32);
  ann = server.player('ann');
  bo = server.player('bo');
  id = pets.create(a(), { name: 'Birch' }).id;
});

describe('taking a copy of your data', () => {
  it('has your characters and settings, never the provider key', () => {
    ai.link(a(), { provider: 'openai', model: 'm', key: 'sk-secret-key', inputPerM: 0, outputPerM: 0, dailyUsd: 0 });
    const out = exportData(a());
    assert.equal(out.pets.length, 1);
    assert.equal(out.stored.ai_link?.length, 1);
    assert.ok(!JSON.stringify(out).includes('sealed'));
  });
  it('copes with a collection that has nothing to list', () => {
    server.storageList = () => ({}) as ReturnType<FakeServer['storageList']>;
    assert.deepEqual(exportData(a()).stored.prefs, []);
  });
  it('leaves out the other guardians of a shared character', () => {
    invite();
    family.accept(b(), { petId: id });
    assert.ok(!JSON.stringify(exportData(a()).pets).includes(bo));
  });
});

describe('deleting an account', () => {
  it('needs your own friend code', () => {
    assert.throws(() => erase(a(), { confirm: 'bo' }), /confirm/);
    assert.throws(() => erase(a(), {}), /no such user/);
  });
  it('removes characters nobody else looks after, and their invitations', () => {
    invite();
    erase(a(), { confirm: 'ann' });
    assert.throws(() => load(b(), id), /no such pet/);
    assert.equal(server.storageList(bo, 'invites').objects.length, 0);
    assert.equal(server.names.has(ann), false);
  });
  it('leaves shared characters with the others', () => {
    invite();
    family.accept(b(), { petId: id });
    erase(a(), { confirm: 'ann' });
    assert.deepEqual(load(b(), id).pet.guardians.map((g) => [g.userId, g.share]), [[bo, 1]]);
  });
  it('forgets your visits to a character you then shared', () => {
    invite();
    family.accept(b(), { petId: id });
    const { pet, version } = load(a(), id);
    pet.seen['visit:' + bo] = 1;
    pet.seen['meet:other'] = 1;
    server.storageWrite([petWrite(pet, version)]);
    assert.ok('visit:' + bo in load(a(), id).pet.seen);
    erase(b(), { confirm: 'bo' });
    assert.deepEqual(load(a(), id).pet.seen, { 'meet:other': 1 });
  });
  it('withdraws invitations you had not answered', () => {
    invite();
    erase(b(), { confirm: 'bo' });
    assert.deepEqual(load(a(), id).pet.invites, []);
  });
  it('is refused under moderation, so it cannot be used to escape it', () => {
    server.storageWrite([record('sanctions', ann, { until: 0, reason: '', banned: false, banRequestedBy: bo })]);
    assert.throws(() => erase(a(), { confirm: 'ann' }), /moderation/);
  });
  it('is refused while you hold a staff role', () => {
    server.storageWrite([record('staff', ann, { role: 'moderator' })]);
    assert.throws(() => erase(a(), { confirm: 'ann' }), /staff role/);
  });
});
