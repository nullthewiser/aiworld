<script setup lang="ts">
// Who you are here, your characters, and what their AI has used.
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { AiOverview } from '@creature/domain';
import AiLinkForm from './AiLinkForm.vue';
import AiUsage from './AiUsage.vue';
import { call } from './api';
import { explain, store } from './store';

const { t, n } = useI18n();
const overview = ref<AiOverview>();

async function load() {
  try {
    overview.value = await call('ai_overview', {});
  } catch (e) {
    explain(e);
  }
}
onMounted(load);
</script>

<template>
  <p>{{ t('code', { code: store.me?.username ?? '' }) }}</p>
  <p>{{ t('coins', { n: store.me?.coins ?? 0 }) }}</p>
  <h2>{{ t('characters') }}</h2>
  <p v-if="!store.me?.pets.length">{{ t('noPets') }}</p>
  <div v-for="pet in store.me?.pets" :key="pet.id">
    <h3>{{ pet.name }} · {{ pet.species }} · {{ t('stage.' + pet.stage) }}</h3>
    <p>{{ t('age', { n: pet.ageDays }) }}</p>
    <ul><li v-for="(value, trait) in pet.temperament" :key="trait">{{ t(String(trait)) }}: {{ n(Math.round(value)) }}</li></ul>
  </div>
  <template v-if="overview">
    <p v-if="overview.platform && overview.platformDailyTokens">{{ t('aiFree', { n: n(overview.platformDailyTokens) }) }}</p>
    <AiUsage :days="overview.days" />
    <AiLinkForm v-if="overview.canLink" :key="overview.link?.model ?? ''" :link="overview.link" @changed="load" />
  </template>
</template>
