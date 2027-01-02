<script setup lang="ts">
// How places, courses and careers work, made from the rules in the game itself, so it reads without a network.
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonInput, IonItem } from '@ionic/vue';
import { beyond, careers, courses, lessons } from '@creature/domain';

const { t } = useI18n();
const search = ref('');
const needs = (levels: Record<string, number>) => Object.entries(levels).map(([skill, count]) => `${t('growth.skills.' + skill)} ${count}`).join(', ');
const facts = computed(() => [
  ...Object.entries(lessons).map(([id, p]) => t('lookUp.teaches', { lesson: t('growth.lesson', { place: t('growth.places.' + id), opens: p.opens, closes: p.closes, fee: p.fee }), skill: t('growth.skills.' + p.skill), seats: p.seats })),
  ...Object.entries(courses).map(([id, levels]) => t('lookUp.course', { course: t('growth.courses.' + id), needs: needs(levels) })),
  ...Object.entries(careers).map(([id, levels]) => t('lookUp.career', { career: t('out.career.' + id), needs: needs(levels) })),
  ...Object.entries(beyond).map(([id, p]) => t('lookUp.trip', { trip: t('beyond.go.' + id, { hours: p.hours, fare: p.fare }), finds: p.finds.map((item) => t('beyond.item.' + item)).join(', ') })),
]);
const found = computed(() => facts.value.filter((fact) => fact.toLowerCase().includes(search.value.trim().toLowerCase())));
</script>

<template>
  <h2>{{ t('lookUp.title') }}</h2>
  <ion-item><ion-input v-model="search" :label="t('lookUp.search')" /></ion-item>
  <ul><li v-for="fact in found" :key="fact">{{ fact }}</li></ul>
  <p v-if="!found.length" role="status">{{ t('lookUp.none') }}</p>
</template>
