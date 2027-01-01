<script setup lang="ts">
// What one friend has opened to us.
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton } from '@ionic/vue';
import { game, type PetView } from '@creature/domain';
import { call } from './api';
import { act, store } from './store';

const props = defineProps<{ username: string }>();
const { t } = useI18n();
const pets = ref<PetView[]>();

onMounted(async () => { pets.value = (await call('pets_of', { username: props.username }).catch(() => ({ pets: [] }))).pets; });

function report(out: { counted: boolean } | undefined) {
  if (out) store.status = out.counted ? t('done') : t('alreadyToday');
}
const visit = async (petId: string) => { report(await act('pet_visit', { petId })); };
const gesture = async (petId: string, name: string) => { report(await act('pet_gesture', { petId, gesture: name })); };
const meet = async (petId: string, otherPetId: string) => { report(await act('pet_meet', { petId, otherPetId })); };
</script>

<template>
  <p v-if="pets && !pets.length">{{ t('nothingOpen') }}</p>
  <div v-for="pet in pets" :key="pet.id">
    <h4>{{ pet.name }} · {{ t('stage.' + pet.stage) }}</h4>
    <ion-button @click="visit(pet.id)">{{ t('visit') }}</ion-button>
    <ion-button v-for="(_, name) in game.social.gestures" :key="name" fill="outline" @click="gesture(pet.id, name)">{{ t('gesture.' + name) }}</ion-button>
    <ion-button v-for="mine in store.me?.pets" :key="mine.id" fill="clear" @click="meet(mine.id, pet.id)">{{ t('introduce', { pet: mine.name }) }}</ion-button>
  </div>
</template>
