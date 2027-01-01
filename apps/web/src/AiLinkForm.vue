<script setup lang="ts">
// Link your own AI account. The key goes to the server once and is never sent back.
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem } from '@ionic/vue';
import { ai, type AiLink } from '@creature/domain';
import ChoiceSelect from './ChoiceSelect.vue';
import { act } from './store';

const props = defineProps<{ link?: AiLink }>();
const emit = defineEmits<{ changed: [] }>();
const { t } = useI18n();
const providers = Object.keys(ai.providers).map((p) => ({ value: p, text: p }));
const provider = ref(props.link?.provider ?? 'openai');
const model = ref(props.link?.model ?? '');
const key = ref('');
const inputPerM = ref(String(props.link?.inputPerM ?? 0));
const outputPerM = ref(String(props.link?.outputPerM ?? 0));
const dailyUsd = ref(String(props.link?.dailyUsd ?? 1));

async function save() {
  const input = { provider: provider.value, model: model.value.trim(), key: key.value.trim(), inputPerM: Number(inputPerM.value), outputPerM: Number(outputPerM.value), dailyUsd: Number(dailyUsd.value) };
  if (await act('ai_link', input, t('done'))) { key.value = ''; emit('changed'); }
}
const remove = async () => { if (await act('ai_unlink', {}, t('done'))) emit('changed'); };
</script>

<template>
  <h2>{{ t('aiOwn') }}</h2>
  <p>{{ link ? t('aiLinked', { provider: link.provider, model: link.model }) : t('aiOwnHelp') }}</p>
  <ChoiceSelect v-model="provider" :label="t('aiProvider')" :options="providers" />
  <ion-item><ion-input v-model="model" :label="t('aiModel')" /></ion-item>
  <ion-item><ion-input v-model="key" type="password" autocomplete="off" :label="t('aiKey')" /></ion-item>
  <ion-item><ion-input v-model="inputPerM" type="number" :label="t('aiInPrice')" /></ion-item>
  <ion-item><ion-input v-model="outputPerM" type="number" :label="t('aiOutPrice')" /></ion-item>
  <ion-item><ion-input v-model="dailyUsd" type="number" :label="t('aiDaily')" /></ion-item>
  <ion-button :disabled="!model.trim() || !key.trim()" @click="save">{{ t('aiLink') }}</ion-button>
  <ion-button v-if="link" fill="outline" color="danger" @click="remove">{{ t('aiUnlink') }}</ion-button>
</template>
