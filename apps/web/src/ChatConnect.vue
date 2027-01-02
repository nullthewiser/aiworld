<script setup lang="ts">
// News from your characters in your own Discord or Slack.
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem } from '@ionic/vue';
import { act } from './store';

const { t } = useI18n();
const url = ref('');
const connect = () => act('chat_connect', { url: url.value.trim() }, t(url.value.trim() ? 'chat.on' : 'chat.off'));
</script>

<template>
  <section :aria-label="t('chat.title')">
    <h3>{{ t('chat.title') }}</h3>
    <p>{{ t('chat.how') }}</p>
    <ion-item><ion-input v-model="url" type="password" :label="t('chat.url')" label-placement="stacked" /></ion-item>
    <ion-button fill="outline" @click="connect">{{ t('chat.save') }}</ion-button>
  </section>
</template>
