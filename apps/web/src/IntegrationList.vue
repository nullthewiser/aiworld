<script setup lang="ts">
// One place to see what can be plugged in, whether it works yet and who pays.
import { useI18n } from 'vue-i18n';
import { integrations } from '@creature/domain';

const { t } = useI18n();
const groups = (['talk', 'world'] as const).map((group) => ({ group, items: integrations.filter((i) => i.group === group) }));
</script>

<template>
  <section :aria-label="t('plugins.title')">
    <h3>{{ t('plugins.title') }}</h3>
    <template v-for="{ group, items } in groups" :key="group">
      <h4>{{ t('plugins.' + group) }}</h4>
      <ul>
        <li v-for="item in items" :key="item.id">{{ t('plugins.name.' + item.id) }}: {{ t('plugins.state.' + item.state) }}, {{ t('plugins.pays.' + item.pays) }}</li>
      </ul>
    </template>
  </section>
</template>
