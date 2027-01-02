// Which screen is showing: each has a URL, so links, back and forward, and Android's back button work.
import { computed, nextTick, onScopeDispose, watch, watchEffect, type WritableComputedRef } from 'vue';
import { createRouter, START_LOCATION, type Router, type RouterHistory } from 'vue-router';
import { abilityFor, type Me } from '@creature/domain';

export const PATHS = { world: '/', pets: '/pets', friends: '/friends', profile: '/profile', create: '/create', settings: '/settings', community: '/community', market: '/market', staffScreen: '/staff' } as const;
export type Screen = keyof typeof PATHS;

/** The screens offered to this player. The server checks every staff action; this only decides what to show. */
export function screensFor(me: Me | undefined, portal: boolean): Screen[] {
  const staff = portal && me !== undefined && abilityFor(me.role).can('read', 'Report');
  return (Object.keys(PATHS) as Screen[]).filter((name) => staff || name !== 'staffScreen');
}

/** Pass hash history in the app, so that a build opened from a file (Electron, Capacitor) works. */
export function screenRouter(history: RouterHistory): Router {
  // The app draws the screen itself, so that the world keeps running while another one shows.
  const component = { render: () => null };
  return createRouter({
    history,
    routes: [
      ...Object.entries(PATHS).map(([name, path]) => ({ name, path, component })),
      { path: '/:unknown(.*)*', redirect: PATHS.world },
    ],
  });
}

export interface ScreenAccess {
  screens: Screen[];
  /** False until the server has said who this is; a link to a staff screen waits for that. */
  known: boolean;
}

export interface ScreenEvents {
  title: (screen: Screen) => string;
  /** Called after moving from one screen to another, once it is drawn. */
  moved: () => void;
}

/** The screen to draw (none while waiting for permission), which can be set to go to another. */
export function useScreen(router: Router, access: () => ScreenAccess, events: ScreenEvents): WritableComputedRef<Screen | undefined> {
  const asked = () => router.currentRoute.value.name as Screen | undefined;
  const screen = computed({
    get: () => access().screens.find((name) => name === asked()),
    set: (name) => { if (name) void router.push(PATHS[name]); },
  });
  watchEffect(() => {
    if (access().known && asked() && !screen.value) void router.replace(PATHS.world);
  });
  watch(() => screen.value && events.title(screen.value), (title) => { if (title) document.title = title; }, { immediate: true });
  onScopeDispose(router.afterEach(async (to, from, failure) => {
    if (failure || from === START_LOCATION || to.path === from.path) return;
    await nextTick();
    events.moved();
  }));
  return screen;
}
