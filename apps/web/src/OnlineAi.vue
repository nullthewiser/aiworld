<script setup lang="ts">
// The AI that answers for you online: the platform's free share, what has been used, and your own account.
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { AiOverview } from '@creature/domain';
import AiGift from './AiGift.vue';
import AiLinkForm from './AiLinkForm.vue';
import AiUsage from './AiUsage.vue';
import { call } from './api';
import { explain } from './store';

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
  <template v-if="overview">
    <p v-if="overview.platform && overview.platformDailyTokens">{{ t('aiFree', { n: n(overview.platformDailyTokens) }) }}</p>
    <p v-if="overview.gifts.earned">{{ t('aiEarned', { n: n(overview.gifts.earned) }) }}</p>
    <AiGift v-if="overview.platform && overview.platformDailyTokens" :left="overview.left" @given="load" />
    <AiUsage :days="overview.days" />
    <AiLinkForm v-if="overview.canLink" :key="overview.link?.model ?? ''" :link="overview.link" @changed="load" />
  </template>
</template>
