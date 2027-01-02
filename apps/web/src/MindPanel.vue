<script setup lang="ts">
// How a character's own loop runs: where they are, its pace, what you taught them and what it used.
import { computed, ref, watch } from 'vue';
import { useIntervalFn } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem, IonTextarea } from '@ionic/vue';
import { DAY, DOINGS, defaultPace, mind, readySkills, waysToTravel, withSkill, type PetView } from '@creature/domain';
import ChoiceSelect from './ChoiceSelect.vue';
import { act, store } from './store';
import { titled } from './titles';

const props = defineProps<{ pet: PetView }>();
const { t, n } = useI18n();
const start = props.pet.pace ?? defaultPace();
const thoughts = ref(String(start.thoughtsPerHour));
const daily = ref(String(start.thoughtsPerDay ?? ''));
const memory = ref(String(start.memoryBytes / 1024));
const notes = ref(start.notes);
// A ready-made skill is added to the notes, where it can be read and changed before saving.
const skill = ref('');
const skills = computed(() => [{ value: '', text: t('mind.noSkill') }, ...readySkills.map((s) => ({ value: s.id, text: titled(s.title) ?? s.id }))]);
watch(skill, (id) => {
  const text = titled(readySkills.find((s) => s.id === id)?.text);
  if (!text) return;
  const added = withSkill(notes.value, text);
  if (added === undefined) store.status = t('commons.full', { name: props.pet.name });
  else notes.value = added;
  skill.value = '';
});
const days = computed(() => [...(props.pet.loop ?? [])].reverse());
// Shown once a harness of their own has decided something.
const own = computed(() => days.value.some((d) => d.own));
const columns = computed(() => ['day', 'actions', 'thoughts', ...(own.value ? ['own'] : []), 'tokens']);

const now = ref(Date.now());
useIntervalFn(() => { now.value = Date.now(); }, 1000);
const busy = computed(() => (!props.pet.retired && (props.pet.busyUntil ?? 0) > now.value ? props.pet.doing : undefined));
const stop = () => act('pet_stop', { petId: props.pet.id }, t('activity.stopped'));

const way = ref('walk');
const ways = computed(() => Object.entries(waysToTravel).map(([value, { fare }]) => ({ value, text: t('travel.' + value, { fare }) })));
const ask = (doing: string) => act('pet_live', { petId: props.pet.id, doing, instead: true, by: way.value }, t('done'));

const chosen = () => ({ thoughtsPerHour: Number(thoughts.value), ...(daily.value === '' ? {} : { thoughtsPerDay: Number(daily.value) }), memoryBytes: Number(memory.value) * 1024 });
const save = () => act('pet_mind', { petId: props.pet.id, ...chosen(), notes: notes.value }, t('done'));
// The same pace for all of them; each keeps what it was taught.
const others = computed(() => (store.me?.pets ?? []).filter((p) => p.id !== props.pet.id && !p.retired));
async function saveAll() {
  await save();
  for (const other of others.value) await act('pet_mind', { petId: other.id, ...chosen(), notes: other.pace?.notes ?? '' }, t('done'));
}
</script>

<template>
  <h3>{{ t('mind.title') }}</h3>
  <p>{{ pet.at ? t('mind.at', { place: t('mind.place.' + pet.at) }) : t('mind.nowhere') }}</p>
  <p>{{ busy ? t('activity.now', { doing: t('activity.doing.' + busy) }) : t('activity.idle') }}</p>
  <ion-button v-if="busy" fill="outline" @click="stop">{{ t('activity.stop') }}</ion-button>
  <template v-if="!pet.retired">
    <p v-if="pet.asks?.wants.length">{{ t(pet.asks.shy ? 'asks.hint' : 'asks.asks', { wants: pet.asks.wants.map((w) => t('asks.want.' + w)).join(', ') }) }}</p>
    <ChoiceSelect v-model="way" :label="t('travel.title')" :options="ways" />
    <p>{{ t('activity.ask') }}</p>
    <ion-button v-for="doing in DOINGS" :key="doing" fill="outline" :disabled="doing === busy" @click="ask(doing)">{{ t('activity.do.' + doing) }}</ion-button>
  </template>
  <p>{{ t('mind.help') }}</p>
  <ion-item><ion-input v-model="thoughts" type="number" min="0" :max="mind.maxThoughtsPerHour" :label="t('mind.thoughts')" /></ion-item>
  <ion-item><ion-input v-model="daily" type="number" min="0" :max="mind.maxThoughtsPerHour * 24" :label="t('mind.daily')" /></ion-item>
  <ion-item><ion-input v-model="memory" type="number" :min="mind.limits.minMemoryBytes / 1024" :max="mind.memoryBytes / 1024" :label="t('mind.memory')" /></ion-item>
  <ChoiceSelect v-model="skill" :label="t('mind.addSkill')" :options="skills" />
  <ion-item><ion-textarea v-model="notes" :maxlength="mind.limits.notes" :label="t('mind.notes')" label-placement="stacked" auto-grow /></ion-item>
  <ion-button @click="save">{{ t('mind.save') }}</ion-button>
  <ion-button v-if="others.length" fill="outline" @click="saveAll">{{ t('mind.saveAll') }}</ion-button>
  <p v-if="!days.length">{{ t('mind.unused') }}</p>
  <table v-else>
    <caption>{{ t('mind.usage') }}</caption>
    <thead><tr><th v-for="head in columns" :key="head" scope="col">{{ t('mind.column.' + head) }}</th></tr></thead>
    <tbody>
      <tr v-for="d in days" :key="d.day">
        <td>{{ new Date(d.day * DAY).toISOString().slice(0, 10) }}</td><td>{{ n(d.actions) }}</td><td>{{ n(d.thoughts) }}</td><td v-if="own">{{ n(d.own ?? 0) }}</td><td>{{ n(d.inputTokens + d.outputTokens) }}</td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
th, td { text-align: left; padding: 0.25rem 0.75rem 0.25rem 0; }
</style>
