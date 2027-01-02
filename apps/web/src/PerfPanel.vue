<script setup lang="ts">
import { IonButton, IonItem, IonToggle } from '@ionic/vue';
import { useI18n } from 'vue-i18n';
import { settings } from './settings';

const { t } = useI18n();
function run() {
  location.assign('?bench=10&seconds=30');
}
</script>

<template>
  <section :aria-label="t('perf.title')">
    <ion-item><ion-toggle v-model="settings.perf">{{ t('perf.record') }}</ion-toggle></ion-item>
    <p>{{ t('perf.about') }}</p>
    <ion-button fill="outline" @click="run">{{ t('perf.bench') }}</ion-button>
  </section>
</template>
