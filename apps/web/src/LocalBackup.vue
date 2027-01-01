<script setup lang="ts">
// Keep a copy of the game on this computer, or bring one back.
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonCheckbox } from '@ionic/vue';
import { loadBackup, saveBackup } from './account';

const { t } = useI18n();
const replace = ref(false);
async function picked(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) await loadBackup(await file.text(), t('backup.restored'));
  // The same file can be picked again.
  input.value = '';
  replace.value = false;
}
</script>

<template>
  <section :aria-label="t('backup.title')">
    <h2>{{ t('backup.title') }}</h2>
    <p>{{ t('backup.what') }}</p>
    <ion-button fill="outline" @click="saveBackup(t('backup.saved'))">{{ t('backup.save') }}</ion-button>
    <p><ion-checkbox v-model="replace" label-placement="end">{{ t('backup.replace') }}</ion-checkbox></p>
    <p><label for="backup-file">{{ t('backup.restore') }} <input id="backup-file" type="file" accept=".json" :disabled="!replace" @change="picked"></label></p>
  </section>
</template>
