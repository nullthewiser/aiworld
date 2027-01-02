<script setup lang="ts">
// What your character remembers, newest first. Only the game on your own computer keeps this where it can be shown.
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton } from '@ionic/vue';
import { chooseMemory, memoriesOf, type Remembered } from './api';
import { explain } from './store';

const props = defineProps<{ petId: string }>();
const { t, d } = useI18n();
const memories = ref<Remembered[]>();

async function load() {
  try {
    memories.value = (await memoriesOf(props.petId))?.slice(-20).reverse();
  } catch (e) {
    explain(e);
  }
}
async function choose(at: number, choice: 'keep' | 'release' | 'forget') {
  await chooseMemory(props.petId, at, choice);
  await load();
}
onMounted(load);
</script>

<template>
  <template v-if="memories">
    <h3>{{ t('memories.title') }}</h3>
    <p v-if="!memories.length">{{ t('memories.none') }}</p>
    <ul v-else>
      <li v-for="m in memories" :key="m.at">
        {{ d(m.at) }}: {{ m.text }}
        <ion-button fill="clear" :aria-pressed="m.kept === true" @click="choose(m.at, m.kept ? 'release' : 'keep')">{{ t('memories.keep') }}</ion-button>
        <ion-button fill="clear" @click="choose(m.at, 'forget')">{{ t('memories.forget') }}</ion-button>
      </li>
    </ul>
    <ion-button fill="outline" @click="load">{{ t('memories.again') }}</ion-button>
  </template>
</template>
