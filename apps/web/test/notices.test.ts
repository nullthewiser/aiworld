import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import type { Me } from '@creature/domain';
import { allowed, announce, news, notifier, type Notifier } from '../src/notices.ts';

const me = (over: Partial<Record<'invites' | 'friends' | 'pets', object[]>> = {}) => ({ invites: [], friends: [], pets: [], ...over }) as unknown as Me;
const pet = (food: number) => ({ id: 'p', name: 'Willow', needs: { food, energy: 90, joy: 90 } });

const device = (permission: string, answer = permission) => {
  const shown: string[] = [];
  const fake = Object.assign(function (this: unknown, title: string) { shown.push(title); }, { permission, requestPermission: () => Promise.resolve(answer) });
  return { shown, to: fake as unknown as Notifier };
};

describe('notifications', () => {
  it('say nothing on the first look, or when nothing changed', () => {
    const now = me({ invites: [{ petId: 'p', petName: 'Willow' }], friends: [{ userId: 'b', username: 'bo', state: 2 }], pets: [pet(5)] });
    assert.deepEqual(news(undefined, now), []);
    assert.deepEqual(news(now, now), []);
  });

  it('tell of invitations, friend requests and a character in need', () => {
    const before = me({ friends: [{ userId: 'b', username: 'bo', state: 1 }], pets: [pet(80)] });
    const after = me({ invites: [{ petId: 'x', petName: 'Fern' }], friends: [{ userId: 'b', username: 'bo', state: 2 }, { userId: 'c', username: 'cy', state: 0 }], pets: [pet(5), { id: 'q', name: 'Guest view' }] });
    assert.deepEqual(news(before, after), [{ key: 'invite', name: 'Fern' }, { key: 'friend', name: 'bo' }, { key: 'needs', name: 'Willow' }]);
  });

  it('are shown only with permission', () => {
    const yes = device('granted'), no = device('denied');
    for (const d of [yes, no]) announce([{ key: 'friend', name: 'bo' }], (n) => `${n.name} wants to be friends`, d.to);
    announce([], () => '', undefined);
    assert.deepEqual([yes.shown, no.shown], [['bo wants to be friends'], []]);
  });

  it('are asked for when switched on', async () => {
    assert.equal(await allowed(undefined), false);
    assert.equal(await allowed(device('granted').to), true);
    assert.equal(await allowed(device('default', 'granted').to), true);
    assert.equal(await allowed(device('default', 'denied').to), false);
    assert.equal(notifier(), (globalThis as { Notification?: unknown }).Notification);
  });
});

describe('work that is waiting', () => {
  it('is announced when there is more of it than before', () => {
    const before = me(), after = { ...me(), waiting: 2 };
    assert.deepEqual(news(before, after), [{ key: 'work', name: '2' }]);
  });
});

describe('a change of mood', () => {
  const feeling = (mood: string) => me({ pets: [{ id: 'p', name: 'Willow', mood }] });
  it('is told when a character turns happy or sad', () => {
    for (const mood of ['happy', 'sad']) assert.deepEqual(news(feeling('content'), feeling(mood)), [{ key: 'moment', name: 'Willow' }]);
  });

  it('says nothing for a mood that has not changed, an everyday one, or a character not seen before', () => {
    assert.deepEqual(news(feeling('sad'), feeling('sad')), []);
    assert.deepEqual(news(feeling('sad'), feeling('content')), []);
    assert.deepEqual(news(me(), feeling('sad')), []);
  });
});
