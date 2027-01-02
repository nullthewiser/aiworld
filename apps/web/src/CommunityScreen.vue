<script setup lang="ts">
// Every shared collection on one screen, drawn from the same rules the server enforces.
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem, IonTextarea } from '@ionic/vue';
import { collection, collections, defaultPace, type Field, type Rpc, findsFor, withSkill } from '@creature/domain';
import ChoiceSelect from './ChoiceSelect.vue';
import LookUp from './LookUp.vue';
import PixelArt from './PixelArt.vue';
import PixelEditor from './PixelEditor.vue';
import { call } from './api';
import { act, explain, store } from './store';
import { settings } from './settings';
import { sharedTown, showTown } from './towns';

const { t, d } = useI18n();
const language = computed(() => Math.max(0, ['en', 'fr', 'es'].indexOf(settings.language)));
const word = (title: string[]) => title[language.value] ?? title[0] ?? '';
const which = ref('library');
const rule = computed(() => collection(which.value));
const options = computed(() => Object.entries(collections).map(([value, c]) => ({ value, text: word(c.title) })));
const fields = computed(() => (rule.value.create === 'staff' && store.me?.role === 'player' ? [] : rule.value.fields));
const prices = computed(() => {
  const { costs, fields: all } = rule.value;
  const choices = all.find((f) => f.name === costs?.field)?.choices ?? [];
  const brought = (value: string) => Object.entries(findsFor(rule.value, { [String(costs?.field)]: value })).map(([item, count]) => ` + ${count} × ${t('beyond.item.' + item)}`).join('');
  return choices.map((c) => `${word(c.title)} ${costs?.coins[c.value] ?? 0}${brought(c.value)}`).join(', ');
});
const form = ref<Record<string, string>>({});
const search = ref('');
const answer = ref('');
const shown = ref<Rpc['commons_list']['out']>({ entries: [], board: [] });

async function run(work: () => Promise<Rpc['commons_list']['out']>): Promise<void> {
  store.status = '';
  try {
    shown.value = await work();
  } catch (e) {
    explain(e);
  }
}
const load = () => run(() => call('commons_list', { collection: which.value, search: search.value }));
const value = (f: Field) => (f.type === 'number' ? Number(form.value[f.name] ?? 0) : form.value[f.name] ?? f.choices?.[0]?.value ?? '');
// The published entry the form is a new version of, if any.
const replacing = ref<string>();
function revise(entry: Rpc['commons_list']['out']['entries'][number]) {
  replacing.value = entry.id;
  form.value = Object.fromEntries(Object.entries(entry.fields).map(([name, v]) => [name, String(v)]));
}
const add = () => run(async () => {
  const out = await call('commons_do', { collection: which.value, move: 'add', ...(replacing.value ? { id: replacing.value } : {}), fields: Object.fromEntries(rule.value.fields.map((f) => [f.name, value(f)])) });
  replacing.value = undefined;
  return out;
});
const move = (id: string, name: string) => run(() => call('commons_do', { collection: which.value, id, move: name, value: answer.value }));
// A gallery of one kind at a time, for the collections that have kinds.
const kind = ref('');
const kinds = computed(() => {
  const choices = rule.value.fields.find((f) => f.name === 'kind')?.choices ?? [];
  return choices.length ? [{ value: '', text: t('commons.all') }, ...choices.map((c) => ({ value: c.value, text: word(c.title) }))] : [];
});
const listed = computed(() => shown.value.entries.filter((e) => !kind.value || e.fields.kind === kind.value));
const isPicture = (name: string) => rule.value.fields.some((f) => f.name === name && f.type === 'picture');
const townOf = (entry: Rpc['commons_list']['out']['entries'][number]) =>
  (entry.fields.kind === 'town' && entry.status === 'published' ? sharedTown(String(entry.fields.body)) : undefined);
const shownValue = (name: string, v: string | number) => {
  const choice = rule.value.fields.find((f) => f.name === name)?.choices?.find((c) => c.value === v);
  return choice ? word(choice.title) : String(v);
};
// A skill someone shared and staff approved becomes part of what your own character has been taught.
const pet = computed(() => store.me?.pets[0]);
function teach(text: string) {
  const own = pet.value;
  if (!own) return;
  const pace = own.pace ?? defaultPace();
  const notes = withSkill(pace.notes, text);
  if (notes === undefined) store.status = t('commons.full', { name: own.name });
  else void act('pet_mind', { petId: own.id, ...pace, notes }, t('commons.taught', { name: own.name }));
}
watch(which, () => {
  form.value = {};
  replacing.value = undefined;
  kind.value = '';
  search.value = '';
  void load();
}, { immediate: true });
</script>

<template>
  <ChoiceSelect v-model="which" :label="t('commons.which')" :options="options" />
  <form v-if="fields.length" @submit.prevent="add">
    <template v-for="f in fields" :key="f.name">
      <PixelEditor v-if="f.type === 'picture'" :label="word(f.title)" :model-value="form[f.name]" @update:model-value="form[f.name] = $event" />
      <ChoiceSelect v-else-if="f.choices" :label="word(f.title)" :model-value="String(form[f.name] ?? f.choices[0]!.value)" :options="f.choices.map((c) => ({ value: c.value, text: word(c.title) }))" @update:model-value="form[f.name] = $event" />
      <ion-item v-else-if="f.type === 'long'"><ion-textarea v-model="form[f.name]" :label="word(f.title)" label-placement="stacked" :maxlength="f.max" auto-grow /></ion-item>
      <ion-item v-else><ion-input v-model="form[f.name]" :type="f.type === 'number' ? 'number' : 'text'" :label="word(f.title)" label-placement="stacked" /></ion-item>
    </template>
    <p v-if="prices">{{ t('commons.costs', { prices }) }}</p>
    <p v-if="replacing" role="status">{{ t('commons.revising') }}</p>
    <ion-button type="submit">{{ t('commons.add') }}</ion-button>
  </form>
  <ion-item><ion-input v-model="search" :label="t('commons.search')" @ion-change="load" /></ion-item>
  <ion-item v-if="which === 'compute'"><ion-input v-model="answer" :label="word(rule.moves.result?.title ?? [])" /></ion-item>
  <ChoiceSelect v-if="kinds.length" v-model="kind" :label="t('commons.show')" :options="kinds" />
  <p v-if="!listed.length">{{ t('commons.none') }}</p>
  <article v-for="entry in listed" :key="entry.id">
    <p><strong>{{ entry.byName }}</strong> · {{ d(entry.at) }} · {{ entry.status }}<template v-if="entry.version"> · {{ t('commons.version', { n: entry.version }) }}</template></p>
        <p v-if="entry.readyAt">{{ t('commons.readyAt', { time: d(entry.readyAt) }) }}</p>
    <template v-for="(v, name) in entry.fields" :key="name">
      <PixelArt v-if="isPicture(String(name))" :art="String(v)" :label="String(entry.fields.name)" />
      <p v-else-if="v !== ''">{{ shownValue(String(name), v) }}</p>
    </template>
    <p v-if="entry.result">{{ entry.result }}</p>
    <ion-button v-if="pet && entry.fields.kind === 'skill' && entry.status === 'published'" fill="clear" @click="teach(String(entry.fields.body))">{{ t('commons.teach', { name: pet.name }) }}</ion-button>
    <ion-button v-if="rule.versions && entry.mine && entry.status === rule.versions.live" fill="clear" @click="revise(entry)">{{ t('commons.revise') }}</ion-button>
    <ion-button v-if="townOf(entry)" fill="clear" @click="showTown(townOf(entry))">{{ t('commons.visit') }}</ion-button>
    <ion-button v-for="name in entry.moves" :key="name" fill="outline" @click="move(entry.id, name)">{{ word(rule.moves[name]!.title) }}<template v-if="entry.counts[name]"> ({{ entry.counts[name] }})</template></ion-button>
  </article>
  <template v-if="shown.board.length">
    <h3>{{ t('commons.board') }}</h3>
    <ol><li v-for="row in shown.board" :key="row.name">{{ row.name }}: {{ row.total }}<template v-if="row.badge"> · {{ t('commons.badge.' + row.badge) }}</template></li></ol>
  </template>
  <LookUp />
</template>
