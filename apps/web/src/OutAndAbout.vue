<script setup lang="ts">
// Rides, moving house, asking around, trying an ability, exams and what work would suit them.
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton } from '@ionic/vue';
import { careersFor, homes, lessons, paths, rides, teamCareers, type PetView } from '@creature/domain';
import { useMagicNames } from './magic';
import ChoiceSelect from './ChoiceSelect.vue';
import { act, store } from './store';

const props = defineProps<{ pet: PetView }>();
const { t } = useI18n();
const life = computed(() => props.pet.life ?? {});
const decide = (what: string, value: unknown) => act('pet_decide', { petId: props.pet.id, what, value }, t('done'));
const home = ref(life.value.home ?? homes.names[0] ?? '');
const skill = ref('learning');
const ability = ref('steady');
const picked = ref(['0', '0', '0']);
const homeChoices = computed(() => homes.names.map((value) => ({ value, text: t('out.home.' + value) })));
const skills = computed(() => Object.values(lessons).map(({ skill: value }) => ({ value, text: t('growth.skills.' + value) })));
const { abilityName } = useMagicNames();
const abilities = computed(() => Object.values(paths).flat().filter((a) => a.rank === 0).map(({ name }) => ({ value: name, text: abilityName(name) })));
// Courses whose lessons are done and whose exam is still to pass.
const ready = computed(() => (props.pet.certificates ?? []).filter((c) => !life.value.passed?.includes(c)));
const careers = computed(() => careersFor(props.pet.skills ?? {}));
const teams = computed(() => teamCareers(props.pet.skills ?? {}, (store.me?.pets ?? []).filter((p) => p.id !== props.pet.id)));
const options = computed(() => ['0', '1', '2'].map((value) => ({ value, text: t('out.answer.' + value) })));
</script>

<template>
  <h3>{{ t('out.title') }}</h3>
  <ion-button v-for="(route, name) in rides" :key="name" fill="outline" @click="decide('ride', name)">{{ t('out.ride.' + name, { fare: route.fare }) }}</ion-button>
  <ChoiceSelect v-model="home" :label="t('out.lives')" :options="homeChoices" />
  <ion-button fill="outline" @click="decide('home', home)">{{ t('out.move', { fare: homes.fare }) }}</ion-button>
  <ChoiceSelect v-model="skill" :label="t('out.about')" :options="skills" />
  <ion-button fill="outline" @click="decide('ask', skill)">{{ t('out.ask') }}</ion-button>
  <ChoiceSelect v-model="ability" :label="t('out.ability')" :options="abilities" />
  <ion-button fill="outline" @click="decide('trial', ability)">{{ t('out.trial') }}</ion-button>
  <ion-button v-for="course in ready" :key="course" fill="outline" @click="decide('exam', course)">{{ t('out.sit', { course: t('growth.courses.' + course) }) }}</ion-button>
  <template v-if="life.exam">
    <ChoiceSelect v-for="(_, i) in picked" :key="i" v-model="picked[i] as string" :label="t(`out.question.${life.exam.course}.${i}`)" :options="options" />
    <ion-button @click="decide('answers', picked.map(Number))">{{ t('out.hand') }}</ion-button>
  </template>
  <p v-if="life.answered" role="status">{{ t('out.went.' + life.answered) }}</p>
  <p v-if="careers.length">{{ t('out.careers', { list: careers.map((c) => t('out.career.' + c)).join(', ') }) }}</p>
  <p v-for="team in teams" :key="team.career">{{ t('out.together', { name: team.with, career: t('out.career.' + team.career) }) }}</p>
</template>
