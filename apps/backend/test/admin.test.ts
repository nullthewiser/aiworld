import { describe, it, beforeEach } from 'mocha';
import assert from 'node:assert/strict';
import * as game from '../../../packages/domain/src/index.ts';
import * as admin from '../src/admin.ts';
import { petWrite } from '../src/store.ts';
import * as pets from '../src/pets.ts';
import * as social from '../src/social.ts';
import { load, petWrite } from '../src/store.ts';
import { me } from '../src/me.ts';
import { gate, markScripted } from '../src/staff.ts';
import { FakeServer } from './fake.ts';

let server: FakeServer, root: string, second: string, mod: string, bo: string;
const as = (id: string, programmatic = false) => server.call(id, undefined, programmatic);

beforeEach(() => {
  server = new FakeServer();
  [root, second, mod, bo] = [server.player('root'), server.player('second'), server.player('mod'), server.player('bo')];
  server.admins.push('dev:root', 'dev:second');
  admin.setRole(as(root), { username: 'mod', role: 'moderator' });
});

describe('roles', () => {
  it('come from the admin list or an admin’s choice', () => {
    assert.equal(me(as(root)).role, 'admin');
    assert.equal(me(as(mod)).role, 'moderator');
    assert.equal(me(as(bo)).role, 'player');
    assert.deepEqual(admin.overview(as(root)).staff, [{ username: 'mod', role: 'moderator' }]);
    admin.setRole(as(root), { username: 'mod', role: 'player' });
    assert.equal(me(as(mod)).role, 'player');
  });
  it('refuse what they do not allow', () => {
    assert.throws(() => admin.overview(as(bo)), { message: 'your role does not allow this' });
    assert.throws(() => admin.setRole(as(mod), { username: 'bo', role: 'admin' }), { message: 'your role does not allow this' });
    assert.throws(() => admin.setRole(as(root), { username: 'bo', role: 'king' }), { message: 'unknown role' });
    assert.throws(() => admin.setSite(as(mod), { announcement: '', readOnly: true }), { message: 'your role does not allow this' });
  });
  it('let a volunteer read reports and nothing more', () => {
    admin.setRole(as(root), { username: 'bo', role: 'volunteer' });
    assert.deepEqual(admin.overview(as(bo)).audit, []);
    assert.throws(() => admin.player(as(bo), { username: 'mod' }), { message: 'your role does not allow this' });
  });
});

describe('reports', () => {
  it('reach moderators once and can be closed', () => {
    admin.report(as(bo), { username: 'mod', kind: 'spam', note: 'twice' });
    admin.report(as(bo, true), { username: 'mod', kind: 'spam', note: 'again' });
    const [report, ...rest] = admin.overview(as(mod)).reports;
    assert.equal(rest.length, 0);
    assert.equal(report?.byScript, true);
    admin.closeReport(as(mod), { reportId: report.id, resolution: 'spoke to them' });
    assert.equal(admin.overview(as(mod)).reports[0]?.open, false);
    assert.ok(admin.overview(as(mod)).audit.some((e) => e.by === 'mod' && e.action === 'report closed'));
  });
  it('are checked', () => {
    assert.throws(() => admin.report(as(bo), { username: 'bo', kind: 'spam', note: 'x' }), { message: 'you cannot report yourself' });
    assert.throws(() => admin.report(as(bo), { username: 'mod', kind: 'nope', note: 'x' }), { message: 'unknown kind of report' });
    assert.throws(() => admin.report(as(bo), { username: 'mod', kind: 'spam', note: ' ' }), { message: 'a note is required, up to 500 characters' });
    assert.throws(() => admin.report(as(bo), { username: 'mod', kind: 'spam', note: 5 }), /a note is required/);
    assert.throws(() => admin.closeReport(as(mod), { reportId: 'none', resolution: 'x' }), { message: 'no such report' });
  });
});

describe('sanctions', () => {
  it('suspends within the role’s limit and blocks changes, not looking', () => {
    assert.throws(() => admin.suspend(as(mod), { username: 'bo', hours: 100, reason: 'x' }), { message: 'between 0 and 72 hours' });
    admin.suspend(as(mod), { username: 'bo', hours: 2, reason: 'spam' });
    assert.throws(() => { gate(as(bo), 'pet_care'); }, { message: 'your account is suspended' });
    gate(as(bo), 'me');
    assert.ok(admin.player(as(mod), { username: 'bo' }).suspendedUntil > 0);
    assert.deepEqual(admin.player(as(mod), { username: 'bo' }).loop, { thoughts: 0, tokens: 0 });
    assert.deepEqual(admin.player(as(mod), { username: 'bo' }).exams, []);
    assert.throws(() => admin.revoke(as(mod), { username: 'bo', course: 'apprentice' }), { message: 'they have not passed that' });
    admin.suspend(as(mod), { username: 'bo', hours: 0, reason: 'lifted' });
    gate(as(bo), 'pet_care');
  });
  it('takes a pass away, so the exam is sat again', () => {
    const kept = pets.create(as(bo), { name: 'Birch' });
    const held = load(as(bo), kept.id);
    server.storageWrite([petWrite({ ...held.pet, life: { passed: ['apprentice', 'guide'] } }, held.version)]);
    admin.revoke(as(mod), { username: 'bo', course: 'apprentice' });
    assert.deepEqual(load(as(bo), kept.id).pet.life?.passed, ['guide']);
  });
  it('bans only with a second person', () => {
    assert.throws(() => admin.approveBan(as(root), { username: 'bo' }), { message: 'ask for the ban first' });
    admin.requestBan(as(root), { username: 'bo', reason: 'abuse' });
    assert.throws(() => admin.approveBan(as(root), { username: 'bo' }), /another admin/);
    assert.throws(() => admin.approveBan(as(mod), { username: 'bo' }), /does not allow/);
    assert.deepEqual(admin.overview(as(second)).banRequests, [{ username: 'bo', by: 'root', reason: 'abuse' }]);
    admin.approveBan(as(second), { username: 'bo' });
    assert.ok(server.banned.has(bo));
    admin.unban(as(root), { username: 'bo' });
    assert.ok(!server.banned.has(bo));
  });
  it('cannot target staff', () => {
    assert.throws(() => admin.suspend(as(root), { username: 'mod', hours: 1, reason: 'x' }), { message: 'remove their staff role first' });
  });
});

describe('site switches', () => {
  it('make the world read-only for players but not staff', () => {
    admin.setSite(as(root), { announcement: 'Back soon', readOnly: true });
    assert.equal(me(as(bo)).site.announcement, 'Back soon');
    assert.throws(() => { gate(as(bo), 'pet_care'); }, { message: 'the world is read-only for now' });
    gate(as(mod), 'pet_care');
    assert.throws(() => admin.setSite(as(root), { announcement: 1, readOnly: true }), { message: 'an announcement up to 200 characters, and read-only yes or no' });
  });
});

describe('API keys', () => {
  it('may do everyday things only, even for an admin', () => {
    gate(as(root, true), 'pet_care');
    assert.throws(() => { gate(as(root, true), 'admin_role'); }, /not been allowed/);
    assert.throws(() => { gate(as(bo, true), 'prefs_set'); }, /not been allowed/);
  });
  it('are shown on the leaderboard', () => {
    const pet = pets.create(as(bo), { name: 'Bit' });
    social.setPrefs(as(bo), { leaderboard: true });
    markScripted(as(bo, true));
    pets.care(as(bo, true), { petId: pet.id, action: 'play' });
    assert.equal(me(as(bo)).board[0]?.scripted, true);
    assert.equal(me(as(bo, true)).programmatic, true);
  });
});

describe('AI use across players', () => {
  it('adds up the last week of every character’s loop', () => {
    const now = as(root).now;
    const day = (ago: number) => ({ day: game.dayOf(now) - ago, actions: 1, thoughts: 2, inputTokens: 30, outputTokens: 5 });
    server.storageWrite([[0, 40], [1]].map((ages, i) => petWrite({ id: `p${i}`, loop: ages.map(day) } as game.Pet)));
    assert.deepEqual(admin.overview(as(root)).loop, { characters: 2, thoughts: 4, tokens: 70 });
  });
});
