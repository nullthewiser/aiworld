<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { IonInput, IonItem, IonSelect, IonSelectOption, IonToggle } from '@ionic/vue';
import { offlineStops, world } from '@creature/domain';
import AccountData from './AccountData.vue';
import ApiKeys from './ApiKeys.vue';
import ChatConnect from './ChatConnect.vue';
import LocalAbout from './LocalAbout.vue';
import IntegrationList from './IntegrationList.vue';
import LocalAi from './LocalAi.vue';
import LocalBackup from './LocalBackup.vue';
import PerfPanel from './PerfPanel.vue';
import ServerSettings from './ServerSettings.vue';
import { allowed, notifier } from './notices';
import { store } from './store';
import { settings } from './settings';

const { t } = useI18n();
const canNotify = notifier() !== undefined;
async function notify(on: boolean) {
  settings.notify = on && await allowed(notifier());
}
</script>

<template>
  <ion-item>
    <ion-select v-model="settings.language" :label="t('language')">
      <ion-select-option v-for="l in world.languages" :key="l" :value="l">{{ l }}</ion-select-option>
    </ion-select>
  </ion-item>
  <ion-item><ion-toggle v-model="settings.offline">{{ t('offlineMode.title') }}</ion-toggle></ion-item>
  <section :aria-label="t('offlineMode.title')">
    <p>{{ t(settings.offline ? 'offlineMode.now' : 'offlineMode.would') }}</p>
    <ul>
      <li v-for="name in offlineStops" :key="name">{{ t('offlineMode.stops.' + name) }}</li>
    </ul>
  </section>
  <ion-item><ion-toggle v-model="settings.weather" :disabled="settings.offline">{{ t('weather') }}</ion-toggle></ion-item>
  <ion-item><ion-input v-model="settings.city" :label="t('city')" /></ion-item>
  <ion-item>
    <ion-select v-model="settings.units" :label="t('units')">
      <ion-select-option value="celsius">°C</ion-select-option>
      <ion-select-option value="fahrenheit">°F</ion-select-option>
    </ion-select>
  </ion-item>
  <ion-item><ion-toggle v-model="settings.speak">{{ t('speak') }}</ion-toggle></ion-item>
  <ion-item><ion-toggle v-model="settings.plain">{{ t('plain') }}</ion-toggle></ion-item>
  <ion-item v-if="canNotify"><ion-toggle :checked="settings.notify" @ion-change="notify($event.detail.checked)">{{ t('notify') }}</ion-toggle></ion-item>
  <IntegrationList />
  <LocalAi />
  <ServerSettings />
  <LocalBackup v-if="store.local" />
  <PerfPanel />
  <LocalAbout v-if="store.local" />
  <ChatConnect v-if="!store.local" />
  <ApiKeys />
  <AccountData />
</template>
