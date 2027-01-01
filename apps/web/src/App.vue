<script setup lang="ts">
import { defineAsyncComponent, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonApp, IonButton, IonContent, IonHeader, IonItem, IonLabel, IonList, IonProgressBar, IonSegment, IonSegmentButton, IonTitle, IonToolbar } from '@ionic/vue';
import { newState, tick, type Profile } from '@creature/core';
import profile from '../../../packages/core/config/animal.json';
import World from './World.vue';
import Designer from './Designer.vue';
import Settings from './Settings.vue';
import { settings } from './settings';
import { loadWeather, type Weather } from './weather';

// The map library is large, so it only loads when asked for.
const MapView = defineAsyncComponent(() => import('./MapView.vue'));
const { t } = useI18n();
const page = ref('world');
const showMap = ref(false);
const weather = shallowRef<Weather>();
watch(() => [settings.weather, settings.city], async () => { weather.value = settings.weather ? await loadWeather(settings.city) : undefined; }, { immediate: true });
const degrees = (c: number) => settings.units === 'fahrenheit' ? Math.round(c * 9 / 5 + 32) + ' °F' : Math.round(c) + ' °C';

const state = shallowRef(newState());
let timer: ReturnType<typeof setInterval>;
// Show the shared animal when a server answers, otherwise simulate locally.
async function step() {
  try {
    const res = await fetch('api/state');
    if (!res.ok) throw new Error();
    state.value = await res.json();
  } catch {
    state.value = tick(state.value, profile as Profile);
  }
}
onMounted(() => { timer = setInterval(step, 2000); });
onUnmounted(() => clearInterval(timer));
</script>

<template>
  <ion-app>
    <ion-header><ion-toolbar><ion-title>{{ profile.name }} the {{ profile.species }}</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <ion-segment v-model="page">
        <ion-segment-button v-for="name in ['world', 'create', 'settings']" :key="name" :value="name">{{ t(name) }}</ion-segment-button>
      </ion-segment>
      <template v-if="page === 'world'">
      <World :action="state.last" :scene="weather?.scene" />
      <p v-if="weather">{{ weather.city }} · {{ degrees(weather.temperature) }} · Open-Meteo</p>
      <MapView v-if="showMap && weather" :latitude="weather.latitude" :longitude="weather.longitude" />
      <ion-button v-else-if="weather" fill="outline" @click="showMap = true">{{ t('map') }}</ion-button>
      <div v-for="(value, need) in state.needs" :key="need">
        <p>{{ need }}: {{ value }}</p>
        <ion-progress-bar :value="value / 100" :aria-label="need" />
      </div>
      <ion-list>
        <ion-item v-for="(entry, i) in [...state.journal].reverse()" :key="state.tick - i">
          <ion-label>{{ entry }}</ion-label>
        </ion-item>
      </ion-list>
      </template>
      <Designer v-else-if="page === 'create'" />
      <Settings v-else />
    </ion-content>
  </ion-app>
</template>
