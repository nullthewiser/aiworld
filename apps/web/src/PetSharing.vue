<script setup lang="ts">
// Privacy and family for one pet.
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonItem, IonRange, IonToggle } from '@ionic/vue';
import { game, policies, type Arrangement, type PetView, type Settings } from '@creature/domain';
import ChoiceSelect from './ChoiceSelect.vue';
import { act, store } from './store';

const props = defineProps<{ pet: PetView }>();
const { t } = useI18n();
const visitOptions = computed(() => policies.settings.visits.map((v) => ({ value: v, text: t('visitsLevel.' + v) })));
const guests = computed(() => (store.me?.friends ?? []).filter((f) => f.state === 0).map((f) => ({ value: f.username, text: f.username })));
const arrangements = computed(() => [{ value: 'co-parents', text: t('coParents') }, { value: 'couple', text: t('couple') }]);
const guest = ref('');
const share = ref(0.5);
const arrangement = ref('co-parents');

async function set(key: keyof Settings, value: string | boolean) {
  if (props.pet.settings?.[key] === value) return;
  const out = await act('pet_setting', { petId: props.pet.id, key, value });
  if (out && !out.applied) store.status = t('waiting');
}
const invite = () => act('pet_invite', { petId: props.pet.id, username: guest.value, share: share.value, arrangement: arrangement.value as Arrangement }, t('sent'));
const leave = () => act('pet_leave', { petId: props.pet.id }, t('done'));
</script>

<template>
  <h3>{{ t('privacyTitle') }}</h3>
  <ChoiceSelect :label="t('visits')" :model-value="pet.settings?.visits ?? 'nobody'" :options="visitOptions" @update:model-value="set('visits', $event)" />
  <ion-item><ion-toggle :checked="pet.settings?.gestures" @ion-change="set('gestures', $event.detail.checked)">{{ t('gestures') }}</ion-toggle></ion-item>
  <ion-item><ion-toggle :checked="pet.settings?.meet" @ion-change="set('meet', $event.detail.checked)">{{ t('meet') }}</ion-toggle></ion-item>
  <ion-item><ion-toggle :checked="pet.settings?.blockWorld" @ion-change="set('blockWorld', $event.detail.checked)">{{ t('blockWorld') }}</ion-toggle></ion-item>
  <ion-item><ion-toggle :checked="pet.settings?.builds" @ion-change="set('builds', $event.detail.checked)">{{ t('builds') }}</ion-toggle></ion-item>
  <h3>{{ t('familyTitle') }}</h3>
  <template v-if="guests.length">
    <ChoiceSelect v-model="guest" :label="t('friend')" :options="guests" />
    <ChoiceSelect v-model="arrangement" :label="t('arrangement')" :options="arrangements" />
    <ion-item><ion-range v-model="share" :min="game.family.minShare" :max="game.family.maxShare" :step="0.1" :label="t('share')" :pin="true" /></ion-item>
    <ion-button :disabled="!guest" @click="invite">{{ t('send') }}</ion-button>
  </template>
  <p v-else>{{ t('noFriends') }}</p>
  <ion-button v-if="(pet.guardians?.length ?? 1) > 1" fill="outline" color="danger" @click="leave">{{ t('leave') }}</ion-button>
</template>
