<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem, IonLabel, IonList, IonListHeader, IonNote } from '@ionic/vue';
import { settings } from './settings';
import { browser, bundled, join, serverAddress } from './servers';

const { t } = useI18n();
const typed = ref('');
const problem = ref('');
const platform = (import.meta as { env?: { VITE_PLATFORM_URL?: string } }).env?.VITE_PLATFORM_URL;
const here = computed(() => bundled(browser.location) ? t('server.thisDevice') : browser.location.origin);

async function connect(text: string) {
  const address = serverAddress(text);
  if (!address) { problem.value = t('server.invalid'); return; }
  if (!settings.servers.includes(address)) settings.servers = [...settings.servers, address];
  settings.server = address;
  problem.value = await join(address, browser) ? '' : t('server.unreachable');
}
function forget(address: string) {
  settings.servers = settings.servers.filter((s) => s !== address);
  if (settings.server === address) settings.server = '';
}
</script>

<template>
  <ion-list>
    <ion-list-header><ion-label>{{ t('server.title') }}</ion-label></ion-list-header>
    <ion-item><ion-note>{{ t('server.now', { where: here }) }}</ion-note></ion-item>
    <ion-item v-for="address in settings.servers" :key="address">
      <ion-label>{{ address }}</ion-label>
      <ion-button slot="end" fill="outline" :disabled="settings.offline" :aria-label="t('server.joinNamed', { address })" @click="connect(address)">{{ t('server.join') }}</ion-button>
      <ion-button slot="end" fill="clear" :aria-label="t('server.forgetNamed', { address })" @click="forget(address)">{{ t('server.forget') }}</ion-button>
    </ion-item>
    <ion-item><ion-input v-model="typed" :label="t('server.address')" label-placement="stacked" placeholder="http://192.168.1.20:8080" inputmode="url" /></ion-item>
    <ion-item>
      <ion-button :disabled="settings.offline" @click="connect(typed)">{{ t('server.connect') }}</ion-button>
      <ion-button v-if="platform" fill="outline" :disabled="settings.offline" @click="connect(platform)">{{ t('server.platform') }}</ion-button>
    </ion-item>
    <ion-item v-if="problem"><ion-note role="alert">{{ problem }}</ion-note></ion-item>
  </ion-list>
</template>
