<script setup lang="ts">
// Take a copy of your data, or delete your account.
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem } from '@ionic/vue';
import { deleteAccount, downloadData } from './account';
import { store } from './store';

const { t } = useI18n();
const typed = ref('');
const confirmed = computed(() => typed.value.trim() === store.me?.username);
</script>

<template>
  <section v-if="store.me" :aria-label="t('account.title')">
    <h2>{{ t('account.title') }}</h2>
    <ion-button fill="outline" @click="downloadData(t('account.downloaded'))">{{ t('account.download') }}</ion-button>
    <p>{{ t('account.warning', { code: store.me.username }) }}</p>
    <ion-item><ion-input v-model="typed" :label="t('account.confirm')" /></ion-item>
    <ion-button color="danger" :disabled="!confirmed" @click="deleteAccount(typed.trim(), t('account.deleted'))">{{ t('account.delete') }}</ion-button>
  </section>
</template>
