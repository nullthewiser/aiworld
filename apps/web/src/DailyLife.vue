<script setup lang="ts">
// Pocket money, spending, routines, limits, voice and what work they have done.
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem, IonRange } from '@ionic/vue';
import { DOINGS, lifeRules, type PetView } from '@creature/domain';
import ChoiceSelect from './ChoiceSelect.vue';
import BeyondTown from './BeyondTown.vue';
import OutAndAbout from './OutAndAbout.vue';
import { act } from './store';

const props = defineProps<{ pet: PetView }>();
const { t, n } = useI18n();
const life = computed(() => props.pet.life ?? {});
const decide = (what: string, value?: unknown) => act('pet_decide', { petId: props.pet.id, what, value }, t('done'));
const spendMost = ref(String(life.value.dailySpend ?? lifeRules.spendingMost));
const name = ref(life.value.preferredName ?? '');
const pronouns = ref(life.value.pronouns ?? '');
const partners = ref(life.value.partners ?? '');
const pitch = ref(life.value.voice?.pitch ?? 1);
const rate = ref(life.value.voice?.rate ?? 1);
const need = ref('food');
const below = ref('30');
const doing = ref<string>('eat');
const forbidden = ref<string>('explore');
const awareness = ref(lifeRules.awareness[1] ?? 'rule');
const needs = computed(() => ['food', 'energy', 'joy'].map((value) => ({ value, text: t(value) })));
const doings = computed(() => DOINGS.map((value) => ({ value, text: t('activity.do.' + value) })));
const levels = computed(() => lifeRules.awareness.map((value) => ({ value, text: t('life.aware.' + value) })));
const addRoutine = () => decide('routines', [...(life.value.routines ?? []), { need: need.value, below: Number(below.value), do: doing.value }]);
const addLimit = () => decide('limits', [...(life.value.limits ?? []).filter((l) => l.doing !== forbidden.value), { doing: forbidden.value, awareness: awareness.value }]);
</script>

<template>
  <h3>{{ t('life.title') }}</h3>
  <ion-button @click="decide('allowance')">{{ t('life.allowance') }}</ion-button>
  <ion-button fill="outline" @click="decide('hurry')">{{ t('life.hurry', { fare: lifeRules.skip.fare }) }}</ion-button>
  <ion-item><ion-input v-model="spendMost" type="number" :label="t('life.spend')" /></ion-item>
  <ion-button fill="outline" @click="decide('dailySpend', Number(spendMost))">{{ t('life.save') }}</ion-button>
  <h4>{{ t('life.routines') }}</h4>
  <ul><li v-for="(r, i) in life.routines" :key="i">{{ t('life.routine', { need: t(r.need), below: r.below, doing: t('activity.do.' + r.do) }) }}</li></ul>
  <ChoiceSelect v-model="need" :label="t('life.need')" :options="needs" />
  <ion-item><ion-input v-model="below" type="number" min="1" max="100" :label="t('life.below')" /></ion-item>
  <ChoiceSelect v-model="doing" :label="t('life.do')" :options="doings" />
  <ion-button fill="outline" @click="addRoutine">{{ t('life.add') }}</ion-button>
  <ion-button fill="clear" @click="decide('routines', [])">{{ t('life.clear') }}</ion-button>
  <h4>{{ t('life.limits') }}</h4>
  <ul><li v-for="l in life.limits" :key="l.doing">{{ t('activity.do.' + l.doing) }} · {{ t('life.aware.' + l.awareness) }}</li></ul>
  <ChoiceSelect v-model="forbidden" :label="t('life.forbid')" :options="doings" />
  <ChoiceSelect v-model="awareness" :label="t('life.knows')" :options="levels" />
  <ion-button fill="outline" @click="addLimit">{{ t('life.add') }}</ion-button>
  <ion-button fill="clear" @click="decide('limits', [])">{{ t('life.clear') }}</ion-button>
  <h4>{{ t('life.them') }}</h4>
  <ion-item><ion-input v-model="name" :maxlength="20" :label="t('life.preferred')" /></ion-item>
  <ion-item><ion-input v-model="pronouns" :maxlength="20" :label="t('life.pronouns')" /></ion-item>
  <ion-item><ion-input v-model="partners" :maxlength="20" :label="t('life.partners')" /></ion-item>
  <ion-button fill="outline" @click="decide('partners', partners)">{{ t('life.savePartners') }}</ion-button>
  <ion-button fill="outline" @click="decide('preferredName', name)">{{ t('life.saveName') }}</ion-button>
  <ion-button fill="outline" @click="decide('pronouns', pronouns)">{{ t('life.savePronouns') }}</ion-button>
  <ion-item><ion-range v-model="pitch" :min="0.5" :max="1.5" :step="0.1" :label="t('life.pitch')" /></ion-item>
  <ion-item><ion-range v-model="rate" :min="0.7" :max="1.3" :step="0.1" :label="t('life.rate')" /></ion-item>
  <ion-button fill="outline" @click="decide('voice', { pitch, rate })">{{ t('life.saveVoice') }}</ion-button>
  <ul><li v-for="(done, job) in life.jobs" :key="job">{{ t('life.worked', { job: t('job.' + job), times: n(done.times), earned: n(done.earned) }) }}</li></ul>
  <OutAndAbout :pet="pet" />
  <BeyondTown :pet="pet" />
</template>
