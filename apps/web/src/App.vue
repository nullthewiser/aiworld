<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useIntervalFn } from '@vueuse/core';
import { useRouter } from 'vue-router';
import { IonApp, IonButton, IonContent, IonHeader, IonItem, IonLabel, IonList, IonSegment, IonSegmentButton, IonTitle, IonToolbar } from '@ionic/vue';
import { ACTIONS, newState, tick } from '@creature/core';
import profile from '../../../packages/core/config/animal.json';
import { plan } from './perf';
import PetDesigner from './PetDesigner.vue';
import AppSettings from './AppSettings.vue';
import MyPets from './MyPets.vue';
import FriendList from './FriendList.vue';
import CommunityScreen from './CommunityScreen.vue';
import MarketScreen from './MarketScreen.vue';
import StaffPanel from './StaffPanel.vue';
import ProfileScreen from './ProfileScreen.vue';
import NeedBars from './NeedBars.vue';
import WelcomeSetup from './WelcomeSetup.vue';
import { refresh, store } from './store';
import { isLocal, staffHere, tellWeather } from './api';
import { settings } from './settings';
import { loadWeather, type Weather } from './weather';
import { tellOffline } from './api';
import { announce, news, notifier } from './notices';
import { browser, resume } from './servers';
import { screensFor, useScreen } from './screens';
import { useController } from './gamepad';

// The map library is large, so it only loads when asked for.
// The 3D view and its physics are large, so they load when the world is first shown.
const GameWorld = defineAsyncComponent(() => import('./GameWorld.vue'));
const MapView = defineAsyncComponent(() => import('./MapView.vue'));
const { t } = useI18n();
const showMap = ref(false);
const portal = ref(false);
const known = ref(false);
const weather = shallowRef<Weather>();
async function updateWeather() {
  weather.value = settings.weather && !settings.offline ? await loadWeather(settings.city) : undefined;
  // On your own computer, your character notices it too.
  const seen = weather.value;
  await tellWeather(seen && { name: seen.scene.name, temperature: seen.temperature });
}
watch(() => [settings.weather, settings.city, settings.offline], () => void updateWeather(), { immediate: true });
watch(() => settings.offline, (offline) => void tellOffline(offline), { immediate: true });
const degrees = (c: number) => settings.units === 'fahrenheit' ? `${Math.round(c * 9 / 5 + 32)} °F` : `${Math.round(c)} °C`;

// While the app is open, look again every minute and tell the player what is new.
watch(() => store.me, (after, before) => {
  if (after && settings.notify) announce(news(before, after), (n) => t('notice.' + n.key, { name: n.name }), notifier());
});
// Characters act on their own, so keep the screen current.
useIntervalFn(() => { if (store.me) void refresh(); }, 15_000);

const state = shallowRef(newState());
// Show the shared animal when a server answers, otherwise simulate locally.
async function step() {
  try {
    const res = await fetch('api/state');
    if (!res.ok) throw new Error('no server');
    state.value = await res.json() as typeof state.value;
  } catch {
    state.value = tick(state.value, profile);
  }
}
// Nothing to simulate once the player has a character of their own.
useIntervalFn(() => { if (!store.me?.pets.length) void step(); }, 2000);
onMounted(() => {
  void resume(settings.server, browser);
  // Where this is running must be known before deciding what a newcomer is told.
  void Promise.allSettled([isLocal().then((local) => { store.local = local; }), refresh(), staffHere().then((here) => { portal.value = here; })]).then(() => { known.value = true; });
});
const signIn = () => { location.assign('bff/login'); };

// The player's own pet once they have one; a local demo animal until then.
const COMPANION_COLOURS: Record<string, string> = { firefly: '#f5e663', otter: '#7a5230', squirrel: '#b5651d', hedgehog: '#8b7d6b' };
const own = computed(() => store.me?.pets[0]);
const title = computed(() => own.value ?? profile);
// Everyone of yours is in the town together; before that, the demo animal.
// The more worn of what the whole town has done and what your own characters know.
const trodden = computed(() => {
  const levels: Record<string, number> = {};
  for (const known of [store.me?.trodden ?? {}, ...(store.me?.pets ?? []).map((p) => p.familiar ?? {})]) {
    for (const [place, level] of Object.entries(known)) levels[place] = Math.max(level, levels[place] ?? 0);
  }
  return levels;
});
const inTown = computed(() => {
  const pets = store.me?.pets ?? [];
  // Companions trot along, small, wherever their character goes.
  if (pets.length) return pets.flatMap((p) => [{ id: p.id, place: p.at, color: p.color, species: p.species, body: p.body, mood: p.mood, power: p.calling?.uses, name: p.name },
    ...(p.companions ?? []).map((c) => ({ id: `${p.id} ${c.kind}`, place: p.at, color: COMPANION_COLOURS[c.kind], species: c.kind, size: 0.4 }))]);
  return [{ id: 'demo', place: state.value.last && ACTIONS[state.value.last].place, species: profile.species }];
});
// Until you have a character, say how to begin: on your own computer, and online once signed in.
// A benchmark needs the town, whether or not anyone has been created yet.
const benching = plan(location.search, import.meta.env.VITE_BENCH as string | undefined, false).bench > 0;
const beginning = computed(() => !own.value && (store.local || (known.value && Boolean(store.me))));
const heading = computed(() => (beginning.value ? 'AIWorld' : `${title.value.name} the ${title.value.species}`));
const screens = computed(() => screensFor(store.me, portal.value));
const region = useTemplateRef<HTMLElement>('region');
const router = useRouter();
const page = useScreen(router, () => ({ screens: screens.value, known: known.value }), {
  title: (name) => `${t(name)} · AIWorld`,
  moved: () => {
    store.status = '';
    void refresh();
    // The new screen is read out and is next in the tab order; the segment stays where it is.
    region.value?.focus({ preventScroll: true });
  },
});
useController({ list: () => screens.value, current: () => page.value, show: (name) => { page.value = name; } }, () => { router.back(); });
</script>

<template>
  <ion-app>
    <ion-header><ion-toolbar><ion-title>{{ heading }}</ion-title><span v-if="store.me" slot="end" class="ion-padding-end">{{ t('coins', { n: store.me.coins }) }}</span></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <ion-segment v-model="page" :scrollable="true">
        <ion-segment-button v-for="name in screens" :key="name" :value="name">{{ t(name) }}</ion-segment-button>
      </ion-segment>
      <p v-if="store.me?.site.announcement" role="note">{{ store.me.site.announcement }}</p>
      <p v-if="store.me && store.me.suspendedUntil > Date.now()" role="alert">{{ t('suspended') }}</p>
      <p role="status">{{ store.status }}</p>
      <section ref="region" tabindex="-1" :aria-label="page && t(page)">
        <WelcomeSetup v-if="page === 'world' && beginning && !benching" />
        <template v-else-if="page === 'world'">
        <GameWorld :characters="inTown" :scene="weather?.scene" :worn="trodden" />
        <p v-if="weather">{{ weather.city }} · {{ degrees(weather.temperature) }} · Open-Meteo</p>
        <MapView v-if="showMap && weather" :latitude="weather.latitude" :longitude="weather.longitude" />
        <ion-button v-else-if="weather" fill="outline" @click="showMap = true">{{ t('map') }}</ion-button>
        <NeedBars :needs="own?.needs ?? state.needs" />
        <ion-list v-if="!own">
          <ion-item v-for="(entry, i) in [...state.journal].reverse()" :key="state.tick - i">
            <ion-label>{{ entry }}</ion-label>
          </ion-item>
        </ion-list>
        </template>
        <template v-else-if="(page === 'pets' || page === 'friends' || page === 'profile') && !store.me">
          <p>{{ store.signedOut ? t('needSignIn') : t('offline') }}</p>
          <ion-button v-if="store.signedOut" @click="signIn">{{ t('signIn') }}</ion-button>
        </template>
        <MyPets v-else-if="page === 'pets'" />
        <FriendList v-else-if="page === 'friends'" />
        <ProfileScreen v-else-if="page === 'profile'" />
        <PetDesigner v-else-if="page === 'create'" />
        <StaffPanel v-else-if="page === 'staffScreen'" />
        <AppSettings v-else-if="page === 'settings'" />
        <CommunityScreen v-else-if="page === 'community'" />
        <MarketScreen v-else-if="page === 'market'" />
      </section>
    </ion-content>
  </ion-app>
</template>
