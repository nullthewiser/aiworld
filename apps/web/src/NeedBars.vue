<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { IonProgressBar } from '@ionic/vue';

defineProps<{ needs: Record<string, number> }>();
const i18n = useI18n();
const label = (need: string) => (i18n.te('need.' + need) ? i18n.t('need.' + need) : need);
</script>

<template>
  <div v-for="(value, need) in needs" :key="need">
    <p>{{ label(need) }}: {{ value }}</p>
    <ion-progress-bar :value="value / 100" :aria-label="label(need)" />
  </div>
</template>
