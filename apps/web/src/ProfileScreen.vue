<script setup lang="ts">
// Who you are here, your characters, and what their AI has used.
import { useI18n } from 'vue-i18n';
import OnlineAi from './OnlineAi.vue';
import { store } from './store';

const { t, n } = useI18n();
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
  <OnlineAi />
</template>
