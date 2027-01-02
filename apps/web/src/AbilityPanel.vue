<script setup lang="ts">
// An optional path with abilities, or a normal life.
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton } from '@ionic/vue';
import { learned, paths, rank, type PetView } from '@creature/domain';
import { useMagicNames } from './magic';
import ChoiceSelect from './ChoiceSelect.vue';
import { act } from './store';

const props = defineProps<{ pet: PetView }>();
const { t, n } = useI18n();
const { pathName, abilityName } = useMagicNames();
const chosen = ref(props.pet.calling?.path ?? 'normal');
const options = computed(() => Object.keys(paths).map((value) => ({ value, text: pathName(value) })));
const known = computed(() => learned(props.pet.calling));
const decide = (what: string, value: string) => act('pet_decide', { petId: props.pet.id, what, value }, t('done'));
</script>

<template>
  <h3>{{ t('magic.title') }}</h3>
  <p v-if="pet.calling">{{ t('magic.rank', { path: pathName(pet.calling.path), rank: n(rank(pet.calling)) }) }}</p>
  <ChoiceSelect v-model="chosen" :label="t('magic.choose')" :options="options" />
  <ion-button fill="outline" @click="decide('path', chosen)">{{ t('magic.take') }}</ion-button>
  <ion-button v-for="a in known" :key="a.name" @click="decide('ability', a.name)">{{ abilityName(a.name) }}</ion-button>
</template>
