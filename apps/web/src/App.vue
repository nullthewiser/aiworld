<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonApp, IonButton, IonContent, IonHeader, IonItem, IonLabel, IonList, IonSegment, IonSegmentButton, IonTitle, IonToolbar } from '@ionic/vue';
import { ACTIONS, newState, tick } from '@creature/core';
import { abilityFor } from '@creature/domain';
import profile from '../../../packages/core/config/animal.json';
import GameWorld from './GameWorld.vue';
import PetDesigner from './PetDesigner.vue';
import AppSettings from './AppSettings.vue';
import MyPets from './MyPets.vue';
import FriendList from './FriendList.vue';
import StaffPanel from './StaffPanel.vue';
import ProfileScreen from './ProfileScreen.vue';
import NeedBars from './NeedBars.vue';
import { refresh, store } from './store';
import { staffHere } from './api';
import { settings } from './settings';
import { loadWeather, type Weather } from './weather';
import { announce, news, notifier } from './notices';
import { browser, resume } from './servers';

// The map library is large, so it only loads when asked for.
const MapView = defineAsyncComponent(() => import('./MapView.vue'));
const { t } = useI18n();
const page = ref('world');
const showMap = ref(false);
const portal = ref(false);
const weather = shallowRef<Weather>();
async function updateWeather() {
  weather.value = settings.weather ? await loadWeather(settings.city) : undefined;
}
watch(() => [settings.weather, settings.city], () => void updateWeather(), { immediate: true });
const degrees = (c: number) => settings.units === 'fahrenheit' ? `${Math.round(c * 9 / 5 + 32)} °F` : `${Math.round(c)} °C`;

// While the app is open, look again every minute and tell the player what is new.
watch(() => store.me, (after, before) => {
  if (after && settings.notify) announce(news(before, after), (n) => t('notice.' + n.key, { name: n.name }), notifier());
});
let looking: ReturnType<typeof setInterval>;

const state = shallowRef(newState());
let timer: ReturnType<typeof setInterval>;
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
onMounted(() => {
  void resume(settings.server, browser);
  timer = setInterval(() => void step(), 2000);
  looking = setInterval(() => { if (settings.notify && store.me) void refresh(); }, 60_000);
  void refresh();
  void staffHere().then((here) => { portal.value = here; });
});
watch(page, () => { store.status = ''; void refresh(); });
const signIn = () => { location.assign('bff/login'); };

// The player's own pet once they have one; a local demo animal until then.
const own = computed(() => store.me?.pets[0]);
const title = computed(() => own.value ?? profile);
// The server checks every staff action; this only decides what to show.
const screens = computed(() => ['world', 'pets', 'friends', 'profile', 'create', 'settings', ...(portal.value && store.me && abilityFor(store.me.role).can('read', 'Report') ? ['staffScreen'] : [])]);
onUnmounted(() => { clearInterval(timer); clearInterval(looking); });
</script>

<template>
  <ion-app>
    <ion-header><ion-toolbar><ion-title>{{ title.name }} the {{ title.species }}</ion-title><span v-if="store.me" slot="end" class="ion-padding-end">{{ t('coins', { n: store.me.coins }) }}</span></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <ion-segment v-model="page" :scrollable="true">
        <ion-segment-button v-for="name in screens" :key="name" :value="name">{{ t(name) }}</ion-segment-button>
      </ion-segment>
      <p v-if="store.me?.site.announcement" role="note">{{ store.me.site.announcement }}</p>
      <p v-if="store.me && store.me.suspendedUntil > Date.now()" role="alert">{{ t('suspended') }}</p>
      <p role="status">{{ store.status }}</p>
      <template v-if="page === 'world'">
      <GameWorld :place="own ? own.at : state.last && ACTIONS[state.last].place" :color="own?.color" :scene="weather?.scene" />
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
      <AppSettings v-else />
    </ion-content>
  </ion-app>
</template>
