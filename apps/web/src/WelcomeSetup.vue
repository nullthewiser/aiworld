<script setup lang="ts">
// The first thing seen before you have a character, on your own computer or online: pick how your character talks and
// where they live, then make them.
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import { IonButton } from '@ionic/vue';
import { localAi } from './api';
import { PATHS } from './screens';
import LocalAi from './LocalAi.vue';
import OnlineAi from './OnlineAi.vue';
import { store } from './store';
import TownPicker from './TownPicker.vue';

const { t } = useI18n();
const silent = ref(false);
async function look() {
  if (store.local) silent.value = (await localAi())?.running === false;
}
onMounted(look);
</script>

<template>
  <h2>{{ t('welcome.title') }}</h2>
  <p>{{ t(store.local ? 'welcome.start' : 'welcome.startOnline') }}</p>
  <p role="note">{{ t('welcome.aiNotice') }}</p>
  <h3>{{ t('welcome.talks') }}</h3>
  <template v-if="store.local">
    <template v-if="silent">
      <p role="note">{{ t('welcome.noAi') }}</p>
      <p><a href="https://ollama.com/download" target="_blank" rel="noopener">{{ t('welcome.getAi') }}</a></p>
      <ion-button fill="outline" @click="look">{{ t('welcome.again') }}</ion-button>
    </template>
    <LocalAi />
  </template>
  <OnlineAi v-else />
  <h3>{{ t('welcome.where') }}</h3>
  <TownPicker />
  <p><RouterLink :to="PATHS.create">{{ t('welcome.create') }}</RouterLink></p>
</template>
