<script setup lang="ts">
// How a character feels right now, as a short moment: its face, a few lines and a little tune.
import { computed, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useIntervalFn, useShare } from '@vueuse/core';
import { IonButton, IonCheckbox, IonItem } from '@ionic/vue';
import { moments, type PetView } from '@creature/domain';
import { tune } from './tune';

const props = defineProps<{ pet: PetView }>();
const { t } = useI18n();
const LINES = ['a', 'b', 'c'] as const;
const mood = computed(() => (props.pet.mood ?? 'content') as keyof typeof moments.moods);
const look = computed(() => moments.moods[mood.value]);
const lines = computed(() => LINES.map((line) => t(`moment.${mood.value}.${line}`, { name: props.pet.name })));
// The device's own share sheet, where it has one: the player picks who sees it.
const { share, isSupported: canShare } = useShare();
const pass = () => share({ title: props.pet.name, text: lines.value.join(' ') });
const sound = ref(true);
const shown = ref(0);
let hush: (() => void) | undefined;
const { pause, resume } = useIntervalFn(() => {
  shown.value += 1;
  if (shown.value >= LINES.length) pause();
}, moments.lineSeconds * 1000, { immediate: false });
function play() {
  hush?.();
  shown.value = 1;
  if (sound.value) hush = tune(look.value.notes);
  resume();
}
onBeforeUnmount(() => { hush?.(); });
// A half circle for the mouth: curving down for a smile, up for a frown, flat in between.
const mouth = computed(() => `M 35 65 Q 50 ${65 + look.value.curve * 18} 65 65`);
</script>

<template>
  <ion-button fill="outline" @click="play">{{ t('moment.play') }}</ion-button>
  <ion-item><ion-checkbox v-model="sound">{{ t('moment.sound') }}</ion-checkbox></ion-item>
  <template v-if="shown">
    <svg class="face" viewBox="0 0 100 100" role="img" :aria-label="t('moment.face', { name: pet.name })">
      <circle cx="50" cy="50" r="46" :fill="pet.color" />
      <ellipse v-for="x in [35, 65]" :key="x" :cx="x" cy="40" rx="5" :ry="5 * look.open" fill="#1b1b1b" />
      <path :d="mouth" fill="none" stroke="#1b1b1b" stroke-width="4" stroke-linecap="round" />
    </svg>
    <div aria-live="polite">
      <p v-for="line in lines.slice(0, shown)" :key="line">{{ line }}</p>
    </div>
    <ion-button v-if="canShare" fill="clear" @click="pass">{{ t('moment.share') }}</ion-button>
  </template>
</template>

<style scoped>
.face { display: block; width: 8rem; height: 8rem; animation: arrive 0.6s ease-out; }
@keyframes arrive { from { transform: scale(0.6); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .face { animation: none; } }
</style>
