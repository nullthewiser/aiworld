<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem, IonLabel } from '@ionic/vue';
import type { ReportView } from '@creature/domain';

defineProps<{ reports: ReportView[]; mayResolve: boolean }>();
const emit = defineEmits<{ close: [reportId: string, resolution: string] }>();
const { t } = useI18n();
const resolution = ref('');
</script>

<template>
  <h2>{{ t('staff.reports') }}</h2>
  <p v-if="!reports.some((r) => r.open)">{{ t('staff.none') }}</p>
  <ion-item v-if="mayResolve && reports.some((r) => r.open)"><ion-input v-model="resolution" :label="t('staff.resolution')" /></ion-item>
  <ion-item v-for="r in reports.filter((x) => x.open)" :key="r.id">
    <ion-label>
      {{ r.against }} · {{ t('reportKind.' + r.kind) }}
      <p>{{ r.note }}</p>
      <p>{{ t('staff.reportedBy', { by: r.by }) }}<span v-if="r.byScript"> · {{ t('scripted') }}</span></p>
    </ion-label>
    <ion-button v-if="mayResolve" slot="end" :disabled="!resolution.trim()" @click="emit('close', r.id, resolution)">{{ t('staff.close') }}</ion-button>
  </ion-item>
</template>
