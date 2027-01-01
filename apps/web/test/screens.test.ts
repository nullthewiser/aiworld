import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { effectScope, nextTick, reactive } from 'vue';
import { createMemoryHistory } from 'vue-router';
import type { Me } from '@creature/domain';
import { screenRouter, screensFor, useScreen, type ScreenAccess } from '../src/screens.ts';

const me = (role: string) => ({ role }) as unknown as Me;
const player = screensFor(me('player'), true);
const moderator = screensFor(me('moderator'), true);

// Navigation and the redirects it causes are all promises, so one turn of the event loop settles them.
const settled = () => new Promise((resolve) => { setImmediate(resolve); });

async function start(path: string, access: ScreenAccess) {
  const router = screenRouter(createMemoryHistory());
  await router.push(path);
  const state = reactive(access);
  const moved: string[] = [];
  const scope = effectScope();
  const screen = scope.run(() => useScreen(router, () => state, { title: (name) => `${name} title`, moved: () => moved.push(router.currentRoute.value.path) }));
  assert.ok(screen);
  await settled();
  return { router, state, moved, screen, scope, path: () => router.currentRoute.value.path };
}

describe('screens', () => {
  it('offer the staff screen only to staff, at the staff address', () => {
    assert.equal(player.includes('staffScreen'), false);
    assert.equal(screensFor(undefined, true).includes('staffScreen'), false);
    assert.equal(screensFor(me('moderator'), false).includes('staffScreen'), false);
    assert.equal(moderator.includes('staffScreen'), true);
  });

  it('have a URL each, and back returns to the one before', async () => {
    const app = await start('/create', { screens: player, known: true });
    assert.equal(app.screen.value, 'create');
    assert.equal(document.title, 'create title');
    app.screen.value = 'settings';
    await settled();
    assert.equal(app.path(), '/settings');
    assert.equal(document.title, 'settings title');
    app.router.back();
    await settled();
    assert.equal(app.screen.value, 'create');
    assert.deepEqual(app.moved, ['/settings', '/create']);
    app.screen.value = undefined;
    await settled();
    assert.equal(app.path(), '/create');
    app.scope.stop();
  });

  it('do not count a change of query as moving', async () => {
    const app = await start('/settings', { screens: player, known: true });
    await app.router.push('/settings?from=here');
    await settled();
    assert.deepEqual(app.moved, []);
    app.scope.stop();
  });

  it('fall back to the world for an unknown address', async () => {
    const app = await start('/nowhere/at/all', { screens: player, known: true });
    assert.equal(app.path(), '/');
    assert.equal(app.screen.value, 'world');
    app.scope.stop();
  });

  it('wait to learn who this is before judging a staff link', async () => {
    const app = await start('/staff', { screens: player, known: false });
    assert.equal(app.screen.value, undefined);
    assert.equal(app.path(), '/staff');
    app.state.screens = moderator;
    app.state.known = true;
    await nextTick();
    assert.equal(app.screen.value, 'staffScreen');
    assert.deepEqual(app.moved, []);
    app.scope.stop();
  });

  it('send someone without permission to the world', async () => {
    const app = await start('/staff', { screens: player, known: false });
    app.state.known = true;
    await settled();
    assert.equal(app.path(), '/');
    assert.deepEqual(app.moved, ['/']);
    app.scope.stop();
  });
});
