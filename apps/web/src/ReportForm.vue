<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem } from '@ionic/vue';
import { access } from '@creature/domain';
import ChoiceSelect from './ChoiceSelect.vue';
import { act } from './store';

const props = defineProps<{ username: string }>();
const emit = defineEmits<{ sent: [] }>();
const { t } = useI18n();
const kind = ref('abuse');
const note = ref('');

async function send() {
  if (await act('report_player', { username: props.username, kind: kind.value, note: note.value }, t('reportSent'))) emit('sent');
}
</script>

<template>
  <ChoiceSelect v-model="kind" :label="t('reportWhy')" :options="access.reportKinds.map((k) => ({ value: k, text: t('reportKind.' + k) }))" />
  <ion-item><ion-input v-model="note" :label="t('reportNote')" :maxlength="500" /></ion-item>
  <ion-button :disabled="!note.trim()" @click="send">{{ t('reportSend') }}</ion-button>
</template>
