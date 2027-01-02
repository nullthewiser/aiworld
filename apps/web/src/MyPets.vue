<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AbilityPanel from './AbilityPanel.vue';
import ChoiceSelect from './ChoiceSelect.vue';
import DailyLife from './DailyLife.vue';
import GrowthPanel from './GrowthPanel.vue';
import MemoryList from './MemoryList.vue';
import MindPanel from './MindPanel.vue';
import NeedBars from './NeedBars.vue';
import PetActions from './PetActions.vue';
import PetSharing from './PetSharing.vue';
import TalkBox from './TalkBox.vue';
import { store } from './store';

const { t } = useI18n();
const chosen = ref('');
const pets = computed(() => store.me?.pets ?? []);
const pet = computed(() => pets.value.find((p) => p.id === chosen.value) ?? pets.value[0]);
const options = computed(() => pets.value.map((p) => ({ value: p.id, text: p.name })));
</script>

<template>
  <p v-if="!pet">{{ t('noPets') }}</p>
  <template v-else>
    <ChoiceSelect v-if="pets.length > 1" :label="t('pets')" :model-value="pet.id" :options="options" @update:model-value="chosen = $event" />
    <h2>{{ pet.name }}</h2>
    <p>{{ t('stage.' + pet.stage) }} · {{ t('age', { n: pet.ageDays }) }} · {{ t('purse', { n: pet.purse ?? 0 }) }} · {{ t('parentFactor', { n: pet.parentFactor ?? 0 }) }}</p>
    <p v-if="pet.retired">{{ t('retired') }}</p>
    <NeedBars v-if="pet.needs" :needs="pet.needs" />
    <PetActions v-if="!pet.retired" :pet="pet" />
    <GrowthPanel :key="pet.id + 'growth'" :pet="pet" />
    <DailyLife v-if="!pet.retired" :key="pet.id + 'life'" :pet="pet" />
    <AbilityPanel v-if="!pet.retired" :key="pet.id + 'magic'" :pet="pet" />
    <TalkBox :key="pet.id" :pet-id="pet.id" :name="pet.name" />
    <MindPanel :key="pet.id + 'mind'" :pet="pet" />
    <MemoryList :key="pet.id + 'memory'" :pet-id="pet.id" />
    <PetSharing v-if="!store.local" :key="pet.id + 'share'" :pet="pet" />
  </template>
</template>
