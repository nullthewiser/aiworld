<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { AiDay, AiSource } from '@creature/domain';

const props = defineProps<{ days: AiDay[] }>();
const { t, n } = useI18n();
const rows = computed(() => props.days.flatMap((day) => (['platform', 'own'] as AiSource[]).flatMap((source) => {
  const totals = day[source];
  return totals ? [{ day: day.day, source, ...totals }] : [];
})));
const sum = (key: 'usd' | 'savedUsd' | 'savedTokens' | 'inputTokens' | 'outputTokens') => rows.value.reduce((total, r) => total + r[key], 0);
const money = (usd: number) => `US$${usd.toFixed(4)}`;
</script>

<template>
  <h2>{{ t('aiUse') }}</h2>
  <p v-if="!rows.length">{{ t('aiNone') }}</p>
  <template v-else>
    <p>{{ t('aiSpent', { usd: money(sum('usd')), tokens: n(sum('inputTokens') + sum('outputTokens')) }) }}</p>
    <p>{{ t('aiSaved', { usd: money(sum('savedUsd')), tokens: n(sum('savedTokens')) }) }}</p>
    <table>
      <thead><tr><th v-for="head in ['day', 'source', 'calls', 'tokens', 'cost', 'reused']" :key="head" scope="col">{{ t('aiColumn.' + head) }}</th></tr></thead>
      <tbody>
        <tr v-for="r in rows" :key="r.day + r.source">
          <td>{{ r.day }}</td><td>{{ t('aiSource.' + r.source) }}</td><td>{{ r.calls }}</td><td>{{ n(r.inputTokens + r.outputTokens) }}</td><td>{{ money(r.usd) }}</td><td>{{ r.cached }}</td>
        </tr>
      </tbody>
    </table>
  </template>
</template>

<style scoped>
th, td { text-align: left; padding: 0.25rem 0.75rem 0.25rem 0; }
</style>
