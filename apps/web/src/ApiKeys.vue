<script setup lang="ts">
// Keys for scripts. The secret is shown once and never stored here.
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem, IonLabel } from '@ionic/vue';
import ChoiceSelect from './ChoiceSelect.vue';
import { createKey, deleteKey, hasGateway, listKeys, type ApiKey } from './api';
import { explain, store } from './store';

const { t, d } = useI18n();
const shown = ref(false);
const keys = ref<ApiKey[]>([]);
const name = ref('');
const days = ref('30');
const made = ref<{ id: string; secret: string }>();
const lifetimes = ['7', '30', '90', '365'];

async function run(work: () => Promise<void>) {
  store.status = '';
  try {
    await work();
    keys.value = await listKeys();
    shown.value = true;
  } catch (e) {
    explain(e);
  }
}
onMounted(async () => { if (await hasGateway() && store.me) await run(() => Promise.resolve()); });
const add = () => run(async () => { made.value = await createKey(name.value.trim(), Number(days.value)); name.value = ''; });
const remove = (id: string) => run(() => deleteKey(id));
</script>

<template>
  <section v-if="shown" :aria-label="t('keysTitle')">
    <h2>{{ t('keysTitle') }}</h2>
    <p>{{ t('keysHelp') }}</p>
    <ion-item><ion-input v-model="name" :label="t('keyName')" :maxlength="40" /></ion-item>
    <ChoiceSelect v-model="days" :label="t('keyLasts')" :options="lifetimes.map((n) => ({ value: n, text: t('days', { n }) }))" />
    <ion-button :disabled="!name.trim()" @click="add">{{ t('keyCreate') }}</ion-button>
    <div v-if="made" role="alert">
      <p>{{ t('keyOnce') }}</p>
      <p><code>{{ made.id }}</code></p>
      <p><code>{{ made.secret }}</code></p>
    </div>
    <ion-item v-for="k in keys" :key="k.id">
      <ion-label>{{ k.name }}<p>{{ t('keyEnds', { date: d(new Date(k.ends)) }) }}</p></ion-label>
      <ion-button slot="end" fill="clear" color="danger" :aria-label="t('keyRemove', { name: k.name })" @click="remove(k.id)">{{ t('remove') }}</ion-button>
    </ion-item>
  </section>
</template>
