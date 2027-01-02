<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { createAvatar } from '@dicebear/core';
import * as openPeeps from '@dicebear/open-peeps';
import { IonButton, IonInput, IonItem, IonRange, IonSelect, IonSelectOption, IonToggle } from '@ionic/vue';
import { bodies, game, quizItems, stockCharacters, traitsFrom, type Design } from '@creature/domain';
import ChoiceSelect from './ChoiceSelect.vue';
import { act, store } from './store';
import { titled } from './titles';

const { t } = useI18n();
const traits = ['trust', 'confidence', 'kindness', 'sociability'] as const;
const [min, max] = game.pet.natureRange;
interface Form { name: string; kind: NonNullable<Design['kind']>; species: string; color: string; randomTraits: boolean; environment: boolean; traits: Record<typeof traits[number], number> }
const blank: Form = { name: '', kind: 'animal', species: '', color: '#6b4226', randomTraits: true, environment: true, traits: { trust: 50, confidence: 50, kindness: 50, sociability: 50 } };
const form = reactive(blank);
const portrait = computed(() => createAvatar(openPeeps, { seed: form.name || 'friend', backgroundColor: [form.color.slice(1)] }).toDataUri());

// Picking a ready-made one fills the form, which stays open to change.
const start = ref('');
const starts = computed(() => [{ value: '', text: t('stock.own') }, ...stockCharacters.map((c) => ({ value: c.id, text: titled(c.title) ?? c.id }))]);
watch(start, (id) => {
  const chosen = stockCharacters.find((c) => c.id === id);
  if (!chosen) return;
  Object.assign(form, { kind: chosen.kind, species: chosen.species ?? '', color: chosen.color, randomTraits: false, traits: { ...chosen.traits } });
});

const body = ref('');
const wearable = computed(() => [{ value: '', text: t('body.own') }, ...bodies.map((b) => ({ value: b.model, text: titled(b.title) ?? b.model }))]);

const answers = reactive<Record<string, number>>({});
function useQuiz() {
  form.traits = traitsFrom(answers);
  form.randomTraits = false;
}

async function save() {
  const design: Design = { kind: form.kind, color: form.color, environment: form.environment };
  if (form.species) design.species = form.species;
  if (body.value) design.body = body.value;
  if (!form.randomTraits) design.traits = { ...form.traits };
  await act('pet_create', { name: form.name, design }, t('saved'));
  if (store.signedOut) location.assign('bff/login');
}
</script>

<template>
  <ChoiceSelect v-model="start" :label="t('stock.start')" :options="starts" />
  <ion-item><ion-input v-model="form.name" :label="t('name')" /></ion-item>
  <ion-item>
    <ion-select v-model="form.kind" :label="t('animal') + ' / ' + t('person')">
      <ion-select-option value="animal">{{ t('animal') }}</ion-select-option>
      <ion-select-option value="person">{{ t('person') }}</ion-select-option>
    </ion-select>
  </ion-item>
  <ion-item v-if="form.kind === 'animal'">
    <ion-select v-model="form.species" :label="t('species')">
      <ion-select-option value="">{{ t('random') }}</ion-select-option>
      <ion-select-option v-for="s in game.species" :key="s" :value="s">{{ s }}</ion-select-option>
    </ion-select>
  </ion-item>
  <ChoiceSelect v-model="body" :label="t('body.label')" :options="wearable" />
  <ion-item>{{ t('color') }}<input v-model="form.color" type="color" slot="end" :aria-label="t('color')" /></ion-item>
  <img v-if="form.kind === 'person'" :src="portrait" alt="portrait" width="160" height="160" />
  <ion-item><ion-toggle v-model="form.randomTraits">{{ t('personality') }}</ion-toggle></ion-item>
  <template v-if="!form.randomTraits">
    <ion-item v-for="name in traits" :key="name"><ion-range v-model="form.traits[name]" :min="min" :max="max" :label="t(name)" /></ion-item>
  </template>
  <details>
    <summary>{{ t('quiz.title') }}</summary>
    <p>{{ t('quiz.note') }}</p>
    <ion-item v-for="item in quizItems" :key="item.id"><ion-range v-model="answers[item.id]" :min="1" :max="5" :step="1" :value="3" :label="item.text" label-placement="stacked" /></ion-item>
    <ion-button fill="outline" @click="useQuiz">{{ t('quiz.use') }}</ion-button>
  </details>
  <ion-item><ion-toggle v-model="form.environment">{{ t('environment') }}</ion-toggle></ion-item>
  <ion-button expand="block" @click="save">{{ t('save') }}</ion-button>
</template>

<style scoped>
summary { padding: 0.5rem 0; }
</style>
