<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { createAvatar } from '@dicebear/core';
import * as openPeeps from '@dicebear/open-peeps';
import { IonButton, IonInput, IonItem, IonRange, IonSelect, IonSelectOption, IonToggle } from '@ionic/vue';
import { game, type Design } from '@creature/domain';
import { createPet } from './api';

const { t } = useI18n();
const traits = ['trust', 'confidence', 'kindness', 'sociability'] as const;
const [min, max] = game.pet.natureRange;
const form = reactive({ name: '', kind: 'animal' as 'animal' | 'person', species: '', color: '#6b4226', randomTraits: true, environment: true, traits: { trust: 50, confidence: 50, kindness: 50, sociability: 50 } });
const status = ref('');
const portrait = computed(() => createAvatar(openPeeps, { seed: form.name || 'friend', backgroundColor: [form.color.slice(1)] }).toDataUri());

async function save() {
  const design: Design = { kind: form.kind, color: form.color, environment: form.environment };
  if (form.species) design.species = form.species;
  if (!form.randomTraits) design.traits = { ...form.traits };
  try {
    await createPet(form.name, design);
    status.value = t('saved');
  } catch (e: any) {
    // Nakama returns rule errors as a Response; anything else means it is unreachable.
    status.value = e?.json ? (await e.json()).message : t('offline');
  }
}
</script>

<template>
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
  <ion-item>{{ t('color') }}<input v-model="form.color" type="color" slot="end" :aria-label="t('color')" /></ion-item>
  <img v-if="form.kind === 'person'" :src="portrait" alt="portrait" width="160" height="160" />
  <ion-item><ion-toggle v-model="form.randomTraits">{{ t('personality') }}</ion-toggle></ion-item>
  <template v-if="!form.randomTraits">
    <ion-item v-for="name in traits" :key="name"><ion-range v-model="form.traits[name]" :min="min" :max="max" :label="t(name)" /></ion-item>
  </template>
  <ion-item><ion-toggle v-model="form.environment">{{ t('environment') }}</ion-toggle></ion-item>
  <ion-button expand="block" @click="save">{{ t('save') }}</ion-button>
  <p role="status">{{ status }}</p>
</template>
