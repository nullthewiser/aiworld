<script setup lang="ts">
// The daily limits on the platform's AI. A box left empty keeps the server's usual number.
import { useI18n } from 'vue-i18n';
import { IonInput, IonItem } from '@ionic/vue';
import { AI_LIMITS, type AiLimits } from '@creature/domain';

const limits = defineModel<AiLimits>({ required: true });
const { t } = useI18n();

function typed(who: (typeof AI_LIMITS)[number], text: unknown) {
  limits.value = { ...limits.value, [who]: text ? Number(text) : undefined };
}
</script>

<template>
  <ion-item v-for="who in AI_LIMITS" :key="who">
    <ion-input type="number" inputmode="numeric" :min="1" :value="limits[who]" :label="t('staff.limit.' + who)" @ion-change="typed(who, $event.detail.value)" />
  </ion-item>
  <p>{{ t('staff.limitNote') }}</p>
</template>
