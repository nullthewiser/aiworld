<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem, IonLabel, IonToggle } from '@ionic/vue';
import { abilityFor, collections, type AiLimits as AiLimitsByWho, type Overview } from '@creature/domain';
import AiLimits from './AiLimits.vue';
import StaffPlayer from './StaffPlayer.vue';
import StaffReports from './StaffReports.vue';
import EdgePanel from './EdgePanel.vue';
import { call } from './api';
import { act, explain, store } from './store';
import { settings } from './settings';

const { t, d, n } = useI18n();
const overview = ref<Overview>();
const announcement = ref('');
const readOnly = ref(false);
const aiPaused = ref(false);
const aiLimits = ref<AiLimitsByWho>({});
const kinds = collections.contributions?.fields.find((f) => f.name === 'kind')?.choices ?? [];
const kindName = (kind: string) => kinds.find((c) => c.value === kind)?.title[Math.max(0, ['en', 'fr', 'es'].indexOf(settings.language))] ?? kind;
const can = computed(() => abilityFor(store.me?.role ?? 'player'));

async function load() {
  try {
    overview.value = await call('admin_overview', {});
    ({ announcement: announcement.value, readOnly: readOnly.value, aiPaused: aiPaused.value = false, aiLimits: aiLimits.value = {} } = overview.value.site);
  } catch (e) {
    explain(e);
  }
}
onMounted(load);
const close = async (reportId: string, resolution: string) => { if (await act('admin_report_close', { reportId, resolution }, t('done'))) await load(); };
const saveSite = async () => { if (await act('admin_site', { announcement: announcement.value, readOnly: readOnly.value, aiPaused: aiPaused.value, aiLimits: aiLimits.value }, t('done'))) await load(); };
</script>

<template>
  <template v-if="overview">
    <StaffReports :reports="overview.reports" :may-resolve="can.can('resolve', 'Report')" @close="close" />
    <p v-if="overview.loop">{{ t('staff.allLoops', { characters: n(overview.loop.characters), thoughts: n(overview.loop.thoughts), tokens: n(overview.loop.tokens) }) }}</p>
    <template v-if="overview.contributions?.length">
      <h2>{{ t('staff.contributions') }}</h2>
      <ul><li v-for="c in overview.contributions" :key="c.kind">{{ t('staff.gave', { kind: kindName(c.kind), verified: n(c.verified), coins: n(c.coins), waiting: n(c.waiting) }) }}</li></ul>
    </template>
    <StaffPlayer v-if="can.can('read', 'Player')" />
    <template v-if="overview.banRequests.length">
      <h2>{{ t('staff.banRequests') }}</h2>
      <ion-item v-for="b in overview.banRequests" :key="b.username"><ion-label>{{ b.username }}<p>{{ b.reason }} · {{ b.by }}</p></ion-label></ion-item>
    </template>
    <EdgePanel v-if="can.can('update', 'Site')" />
    <template v-if="can.can('update', 'Site')">
      <h2>{{ t('staff.site') }}</h2>
      <ion-item><ion-input v-model="announcement" :label="t('staff.announcement')" :maxlength="200" /></ion-item>
      <ion-item><ion-toggle v-model="readOnly">{{ t('staff.readOnly') }}</ion-toggle></ion-item>
      <ion-item><ion-toggle v-model="aiPaused">{{ t('staff.aiPaused') }}</ion-toggle></ion-item>
      <AiLimits v-model="aiLimits" />
      <ion-button @click="saveSite">{{ t('staff.saveSite') }}</ion-button>
    </template>
    <template v-if="overview.audit.length">
      <h2>{{ t('staff.audit') }}</h2>
      <ul><li v-for="(e, i) in overview.audit" :key="i">{{ d(new Date(e.at)) }} · {{ e.by }} · {{ e.action }} · {{ e.target }}</li></ul>
    </template>
  </template>
</template>
