<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonItem, IonLabel, IonToggle } from '@ionic/vue';
import type { Edge, Rpc } from '@creature/domain';
import { call } from './api';
import { act, explain } from './store';

const { t } = useI18n();
const edge = ref<Edge>();

onMounted(async () => {
  try {
    edge.value = await call('admin_edge', {});
  } catch (e) {
    explain(e);
  }
});
async function change(input: Rpc['admin_edge_set']['in']) {
  edge.value = await act('admin_edge_set', input, t('done')) ?? edge.value;
}
const attack = (event: CustomEvent<{ checked: boolean }>) => void change({ underAttack: event.detail.checked });
</script>

<template>
  <template v-if="edge">
    <h2>{{ t('edge.title') }}</h2>
    <p v-if="!edge.connected">{{ t('edge.off') }}</p>
    <template v-else>
      <p>{{ t('edge.level', { level: edge.securityLevel }) }}</p>
      <ion-item><ion-toggle :checked="edge.securityLevel === 'under_attack'" @ion-change="attack">{{ t('edge.attack') }}</ion-toggle></ion-item>
      <ion-item><ion-label>{{ t('edge.purge') }}</ion-label><ion-button slot="end" @click="change({ purge: true })">{{ t('edge.purge') }}</ion-button></ion-item>
    </template>
  </template>
</template>
