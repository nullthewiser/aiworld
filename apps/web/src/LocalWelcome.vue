<script setup lang="ts">
// The first thing seen on your own computer, before there is a character.
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import { IonButton } from '@ionic/vue';
import { localAi } from './api';
import { PATHS } from './screens';

const { t } = useI18n();
const silent = ref(false);
async function look() {
  silent.value = (await localAi())?.running === false;
}
onMounted(look);
</script>

<template>
  <h2>{{ t('welcome.title') }}</h2>
  <p>{{ t('welcome.start') }}</p>
  <p role="note">{{ t('welcome.aiNotice') }}</p>
  <template v-if="silent">
    <p role="note">{{ t('welcome.noAi') }}</p>
    <p><a href="https://ollama.com/download" target="_blank" rel="noopener">{{ t('welcome.getAi') }}</a></p>
    <ion-button fill="outline" @click="look">{{ t('welcome.again') }}</ion-button>
  </template>
  <p><RouterLink :to="PATHS.create">{{ t('welcome.create') }}</RouterLink></p>
  <p><RouterLink :to="PATHS.settings">{{ t('welcome.settings') }}</RouterLink></p>
</template>
