<script setup lang="ts">
// Say something to your character. The reply is shown as plain text.
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem } from '@ionic/vue';
import { ai } from '@creature/domain';
import { call } from './api';
import { settings } from './settings';
import { useAloud } from './speech';
import { explain, store } from './store';

const props = defineProps<{ petId: string; name: string }>();
const { t } = useI18n();
const message = ref('');
const reply = ref('');
const waiting = ref(false);
const aloud = useAloud(() => settings.language);

async function say() {
  store.status = '';
  waiting.value = true;
  try {
    reply.value = (await call('pet_talk', { petId: props.petId, message: message.value })).reply;
    message.value = '';
    if (settings.speak) aloud(reply.value);
  } catch (e) {
    explain(e);
  } finally {
    waiting.value = false;
  }
}
</script>

<template>
  <ion-item>
    <ion-input v-model="message" :label="t('talkTo', { name })" :maxlength="ai.maxMessage" />
    <ion-button slot="end" :disabled="!message.trim() || waiting" @click="say">{{ t('say') }}</ion-button>
  </ion-item>
  <p aria-live="polite">{{ reply && `${name}: ${reply}` }}</p>
</template>
