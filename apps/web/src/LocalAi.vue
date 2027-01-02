<script setup lang="ts">
// Which AI talks and thinks, when the game runs on your own computer.
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem, IonLabel, IonList, IonListHeader, IonNote, IonToggle } from '@ionic/vue';
import { addressParts, catalogue, type AiStatus } from '@creature/domain';
import ChoiceSelect from './ChoiceSelect.vue';
import { chooseModel, localAi, testModel } from './api';
import { explain, store } from './store';

const { t } = useI18n();
const status = ref<AiStatus>();
const none: Record<string, string> = {};
const form = reactive({ provider: 'ollama', url: '', fields: none, model: '', key: '', dailyRequests: '200', acceptAgent: false });
const entry = computed(() => catalogue[form.provider]);
const parts = computed(() => (entry.value?.kind === 'platform' ? addressParts(entry.value.url) : []));
const ownAddress = computed(() => ['local', 'agent', 'custom'].includes(String(entry.value?.kind)));
const providers = Object.entries(catalogue).map(([value, p]) => ({ value, text: p.name }));

async function load() {
  status.value = await localAi();
  const now = status.value;
  if (now) Object.assign(form, { provider: now.provider, url: now.url, fields: { ...now.fields }, model: now.model, key: '', dailyRequests: String(now.dailyRequests) });
}
function picked(provider: string) {
  const url = catalogue[provider]?.url ?? '';
  const named: Record<string, string> = { openclaw: 'openclaw/default', hermes: 'hermes-agent' };
  const model = named[provider] ?? '';
  Object.assign(form, { provider, url, fields: {}, model, key: '', acceptAgent: false });
}
async function run(work: () => Promise<unknown>) {
  store.status = '';
  try {
    await work();
  } catch (e) {
    explain(e);
  }
}
const save = () => run(async () => {
  await chooseModel({ ...form, fields: { ...form.fields }, dailyRequests: Number(form.dailyRequests) });
  await load();
  store.status = t('done');
});
const test = () => run(async () => {
  const result = await testModel();
  store.status = t(result.ok ? 'localAi.works' : 'localAi.failed', { reply: result.reply });
});
onMounted(() => run(load));
</script>

<template>
  <ion-list v-if="status">
    <ion-list-header><ion-label>{{ t('localAi.title') }}</ion-label></ion-list-header>
    <ChoiceSelect :label="t('localAi.provider')" :model-value="form.provider" :options="providers" @update:model-value="picked" />
    <ion-item v-if="entry?.kind === 'agent'"><ion-note role="alert">{{ t('localAi.agentWarning') }}</ion-note></ion-item>
    <ion-item v-if="entry?.kind === 'agent'"><ion-toggle v-model="form.acceptAgent">{{ t('localAi.agentAccept') }}</ion-toggle></ion-item>
    <ion-item v-if="ownAddress"><ion-input v-model="form.url" :label="t('localAi.address')" label-placement="stacked" /></ion-item>
    <ion-item v-for="part in parts" :key="part"><ion-input v-model="form.fields[part]" :label="t('localAi.part.' + part)" label-placement="stacked" /></ion-item>
    <ion-item v-if="entry?.auth === 'google'"><ion-note>{{ t('localAi.google') }}</ion-note></ion-item>
    <template v-else>
      <ion-item><ion-input v-model="form.key" type="password" autocomplete="off" :label="t('localAi.key')" label-placement="stacked" /></ion-item>
      <ion-item v-if="status.hasKey"><ion-note>{{ t(status.keyKept ? 'localAi.keyKept' : 'localAi.keyNow') }}</ion-note></ion-item>
    </template>
    <ion-item><ion-input v-model="form.model" :label="t('localAi.model')" label-placement="stacked" list="ai-models" /></ion-item>
    <ChoiceSelect v-if="status.models.length && status.provider === form.provider" :label="t('localAi.listed')" :model-value="form.model" :options="status.models.map((m) => ({ value: m, text: m }))" @update:model-value="form.model = $event" />
    <ion-item v-if="!status.running"><ion-note role="status">{{ t('localAi.off') }}</ion-note></ion-item>
    <ion-item v-if="entry?.kind !== 'local' && entry?.kind !== 'custom'"><ion-input v-model="form.dailyRequests" type="number" min="0" :label="t('localAi.daily')" label-placement="stacked" /></ion-item>
    <ion-item>
      <ion-button @click="save">{{ t('localAi.save') }}</ion-button>
      <ion-button fill="outline" @click="test">{{ t('localAi.test') }}</ion-button>
    </ion-item>
  </ion-list>
</template>
