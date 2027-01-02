<script setup lang="ts">
// Who a character is becoming: manner, form, the world around it, companions and young.
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem } from '@ionic/vue';
import { useShare } from '@vueuse/core';
import { lessons, type Happening, type PetView } from '@creature/domain';
import ChoiceSelect from './ChoiceSelect.vue';
import MoodMoment from './MoodMoment.vue';
import { act, store } from './store';

const props = defineProps<{ pet: PetView }>();
const { t, n, d } = useI18n();
const words = ({ type, about }: Happening) => {
  if (type === 'befriended') return t('growth.kinds.' + about);
  if (type === 'met') return t('met.' + about);
  return type === 'went' ? t('mind.place.' + about) : about;
};
const other = ref('');
const childName = ref('');
const partners = computed(() => (store.me?.pets ?? []).filter((p) => p.id !== props.pet.id && p.kind === props.pet.kind).map((p) => ({ value: p.id, text: p.name })));
const history = computed(() => [...(props.pet.history ?? [])].reverse());
const diary = computed(() => [...(props.pet.diary ?? [])].reverse().slice(0, 10));
const copied = ref(false);
// Made from the game alone, so it holds nothing anyone typed. Pasting it somewhere is the player's choice.
async function copyScene() {
  await navigator.clipboard.writeText(props.pet.scene ?? '');
  copied.value = true;
}
// The device's own share sheet, where it has one.
const { share, isSupported: canShare } = useShare();
const shareScene = () => share({ text: props.pet.scene ?? '' });
const traits = ['trust', 'confidence', 'kindness', 'sociability'] as const;

// East of Greenwich is ahead; the browser counts the other way round.
const attend = (place: string) => act('pet_attend', { petId: props.pet.id, place, offsetMinutes: -new Date().getTimezoneOffset() }, t('growth.learned'));
async function befriend() {
  const out = await act('pet_befriend', { petId: props.pet.id });
  if (out) store.status = t(out.joined ? 'growth.joined' : 'growth.shy');
}
const breed = () => act('pet_breed', { petId: props.pet.id, otherPetId: other.value || (partners.value[0]?.value ?? ''), name: childName.value }, t('growth.born'));
</script>

<template>
  <h3>{{ t('growth.title') }}</h3>
  <p v-if="pet.mood" :class="['mood', pet.mood]">{{ t('mood.' + pet.mood) }}</p>
  <MoodMoment :key="pet.id + (pet.mood ?? '')" :pet="pet" />
  <p v-if="pet.festival">{{ t('festival.' + pet.festival) }}</p>
  <p v-if="pet.event">{{ t('townEvent.' + pet.event) }}</p>
  <p>{{ t('growth.manners', { words: pet.manners.join(', ') }) }}</p>
  <p v-if="pet.form">{{ t('growth.form', { form: t('growth.forms.' + pet.form) }) }}</p>
  <p v-if="pet.favourite">{{ t('growth.favourite', { place: t('mind.place.' + pet.favourite) }) }}</p>
  <ul><li v-for="(level, place) in pet.familiar" v-show="level > 0" :key="place">{{ t('growth.familiar', { place: t('mind.place.' + place), level }) }}</li></ul>
  <p v-if="pet.season">{{ t('growth.season', { season: t('growth.seasons.' + pet.season) }) }} <span v-if="pet.here">{{ t('growth.here.' + pet.here) }}</span></p>
  <template v-if="pet.wild && !pet.retired">
    <p>{{ t('growth.wild', { kind: t('growth.kinds.' + pet.wild) }) }}</p>
    <ion-button fill="outline" @click="befriend">{{ t('growth.befriend') }}</ion-button>
  </template>
  <template v-if="pet.companions?.length">
    <h4>{{ t('growth.companions') }}</h4>
    <ul><li v-for="c in pet.companions" :key="c.kind">{{ t('growth.kinds.' + c.kind) }}</li></ul>
  </template>
  <template v-if="partners.length && ['adult', 'elder'].includes(pet.stage)">
    <ChoiceSelect :label="t('growth.young')" :model-value="other || partners[0]!.value" :options="partners" @update:model-value="other = $event" />
    <ion-item><ion-input v-model="childName" :maxlength="20" :label="t('growth.childName')" /></ion-item>
    <ion-button @click="breed">{{ t('growth.breed') }}</ion-button>
  </template>
  <template v-if="!pet.retired && pet.stage !== 'baby'">
    <h4>{{ t('growth.learn') }}</h4>
    <ion-button v-for="(rule, place) in lessons" :key="place" fill="outline" @click="attend(place)">{{ t('growth.lesson', { place: t('growth.places.' + place), opens: rule.opens, closes: rule.closes, fee: rule.fee }) }}</ion-button>
    <p v-if="pet.certificates?.length">{{ t('growth.certificates', { list: pet.certificates.map((c) => t('growth.courses.' + c)).join(', ') }) }}</p>
    <p v-if="pet.nextCourse">{{ t('growth.nextCourse', { course: t('growth.courses.' + pet.nextCourse.course), left: pet.nextCourse.left }) }}</p>
    <ul><li v-for="(level, skill) in pet.skills" :key="skill">{{ t('growth.skill', { skill: t('growth.skills.' + skill), level }) }}</li></ul>
  </template>
  <template v-if="diary.length">
    <h4>{{ t('growth.diary') }}</h4>
    <ul><li v-for="entry in diary" :key="entry.type + entry.at">{{ d(entry.at) }} · {{ t('growth.happened.' + entry.type, { about: words(entry) }) }}</li></ul>
  </template>
  <template v-if="pet.scene">
    <h4>{{ t('growth.moment') }}</h4>
    <p>{{ pet.scene }}</p>
    <ion-button fill="outline" @click="copyScene">{{ t(copied ? 'growth.copied' : 'growth.copy') }}</ion-button>
    <ion-button v-if="canShare" fill="outline" @click="shareScene">{{ t('growth.share') }}</ion-button>
  </template>
  <table v-if="history.length > 1">
    <caption>{{ t('growth.history') }}</caption>
    <thead><tr><th scope="col">{{ t('growth.day') }}</th><th v-for="trait in traits" :key="trait" scope="col">{{ t(trait) }}</th></tr></thead>
    <tbody><tr v-for="past in history" :key="past.day"><th scope="row">{{ n(past.day - history[history.length - 1]!.day + 1) }}</th><td v-for="trait in traits" :key="trait">{{ n(past.temperament[trait]) }}</td></tr></tbody>
  </table>
</template>

<style scoped>
.mood { font-size: 1.2rem; }
.happy { animation: bounce 1s ease-in-out 3; }
@keyframes bounce { 50% { transform: translateY(-4px); } }
@media (prefers-reduced-motion: reduce) { .happy { animation: none; } }
</style>
