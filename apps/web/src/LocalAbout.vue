<script setup lang="ts">
// What leaves this computer, and what to send when something goes wrong.
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonTextarea } from '@ionic/vue';
import { diagnostics, licences } from './api';

const { t } = useI18n();
const report = ref<string>();
const notices = ref<string>();
async function showReport() {
  report.value = await diagnostics();
}
async function showNotices() {
  notices.value = await licences();
}
</script>

<template>
  <section :aria-label="t('about.title')">
    <h2>{{ t('about.title') }}</h2>
    <p>{{ t('about.privacy') }}</p>
    <p>
      <a href="https://github.com/nullthewiser/aiworld/issues/new" target="_blank" rel="noopener">{{ t('about.problem') }}</a>
      {{ t('about.public') }}
    </p>
    <p><a href="https://github.com/nullthewiser/aiworld/releases" target="_blank" rel="noopener">{{ t('about.newer') }}</a></p>
    <ion-button fill="outline" @click="showReport">{{ t('about.show') }}</ion-button>
    <template v-if="report">
      <p>{{ t('about.safe') }}</p>
      <ion-textarea :value="report" :aria-label="t('about.report')" readonly auto-grow />
    </template>
    <ion-button fill="clear" @click="showNotices">{{ t('about.showLicences') }}</ion-button>
    <ion-textarea v-if="notices" :value="notices" :aria-label="t('about.licences')" readonly :rows="12" />
  </section>
</template>
