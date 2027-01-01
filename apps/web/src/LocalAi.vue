<script setup lang="ts">
// Which model on this computer talks and thinks, and whether it is answering.
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonItem, IonLabel, IonList, IonListHeader, IonNote } from '@ionic/vue';
import ChoiceSelect from './ChoiceSelect.vue';
import { chooseModel, localAi, type LocalAi } from './api';
import { explain } from './store';

const { t } = useI18n();
const status = ref<LocalAi>();

async function load(model?: string) {
  try {
    if (model) await chooseModel(model);
    status.value = await localAi();
  } catch (e) {
    explain(e);
  }
}
onMounted(() => load());
</script>

<template>
  <ion-list v-if="status">
    <ion-list-header><ion-label>{{ t('localAi.title') }}</ion-label></ion-list-header>
    <ChoiceSelect v-if="status.models.length" :label="t('localAi.model')" :model-value="status.model" :options="status.models.map((m) => ({ value: m, text: m }))" @update:model-value="load($event)" />
    <ion-item v-else><ion-note role="status">{{ t(status.running ? 'localAi.none' : 'localAi.off') }}</ion-note></ion-item>
    <ion-item><ion-button fill="outline" @click="load()">{{ t('localAi.again') }}</ion-button></ion-item>
  </ion-list>
</template>
