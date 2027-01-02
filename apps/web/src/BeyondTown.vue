<script setup lang="ts">
// Trips past the edge of town, and the collection they bring home.
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useIntervalFn } from '@vueuse/core';
import { IonButton } from '@ionic/vue';
import { beyond, type PetView } from '@creature/domain';
import { act } from './store';

const props = defineProps<{ pet: PetView }>();
const { t, locale } = useI18n();
const now = ref(Date.now());
useIntervalFn(() => { now.value = Date.now(); }, 60_000);
const away = computed(() => props.pet.life?.away);
const back = computed(() => !!away.value && now.value >= away.value.until);
const finds = computed(() => Object.entries(props.pet.life?.finds ?? {}).map(([item, count]) => `${t('beyond.item.' + item)} × ${count}`).join(', '));
const decide = (what: string, value?: string) => act('pet_decide', { petId: props.pet.id, what, value }, t('done'));
</script>

<template>
  <h3>{{ t('beyond.title') }}</h3>
  <template v-if="!away">
    <ion-button v-for="(place, name) in beyond" :key="name" fill="outline" @click="decide('venture', name)">{{ t('beyond.go.' + name, { hours: place.hours, fare: place.fare }) }}</ion-button>
  </template>
  <ion-button v-else-if="back" @click="decide('back')">{{ t('beyond.welcome') }}</ion-button>
  <p v-else role="status">{{ t('beyond.away', { time: new Date(away.until).toLocaleTimeString(locale, { timeStyle: 'short' }) }) }}</p>
  <p v-if="finds">{{ t('beyond.found', { list: finds }) }}</p>
</template>
