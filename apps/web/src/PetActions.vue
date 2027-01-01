<script setup lang="ts">
// Care, work and shopping for one pet.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton } from '@ionic/vue';
import { game, type PetView } from '@creature/domain';
import { act, store } from './store';

const props = defineProps<{ pet: PetView }>();
const { t } = useI18n();
const jobs = computed(() => Object.entries(game.jobs).filter(([, j]) => j.stages.includes(props.pet.stage)).map(([name]) => name));
const items = Object.entries(game.items);

async function care(action: string) {
  const out = await act('pet_care', { petId: props.pet.id, action });
  if (out && !out.counted) store.status = t('enough');
}
async function work(job: string) {
  const out = await act('pet_work', { petId: props.pet.id, job });
  if (out) store.status = t('earned', { n: out.pay });
}
const buy = (item: string, from: 'wallet' | 'purse') => act('shop_buy', { petId: props.pet.id, item, from }, t('done'));
</script>

<template>
  <h3>{{ t('careTitle') }}</h3>
  <ion-button v-for="(_, name) in game.actions" :key="name" @click="care(name)">{{ t('care.' + name) }}</ion-button>
  <h3>{{ t('jobsTitle') }}</h3>
  <ion-button v-for="name in jobs" :key="name" fill="outline" @click="work(name)">{{ t('job.' + name) }}</ion-button>
  <p v-if="!jobs.length">{{ t('noJobs') }}</p>
  <h3>{{ t('shopTitle') }}</h3>
  <template v-for="[name, item] in items" :key="name">
    <ion-button fill="outline" @click="buy(name, 'wallet')">{{ t('buy', { item: t('item.' + name), n: item.price }) }}</ion-button>
    <ion-button v-if="(pet.purse ?? 0) >= item.price" fill="clear" @click="buy(name, 'purse')">{{ t('fromPurse', { item: t('item.' + name) }) }}</ion-button>
  </template>
</template>
