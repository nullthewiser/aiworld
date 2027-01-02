<script setup lang="ts">
// Draw a square at a time: pick a colour, then press the squares. Every square is a named button.
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton } from '@ionic/vue';
import { blankPicture, picture } from '@creature/domain';
import ChoiceSelect from './ChoiceSelect.vue';

const props = defineProps<{ modelValue?: string; label: string }>();
const emit = defineEmits<{ 'update:modelValue': [art: string] }>();
const { t } = useI18n();
const { side, colours } = picture;
const brush = ref('k');
const cells = computed(() => Array.from(props.modelValue ?? blankPicture()));
const name = (letter: string) => t('paint.names.' + letter);
function paint(at: number) {
  emit('update:modelValue', cells.value.map((letter, i) => (i === at ? brush.value : letter)).join(''));
}
</script>

<template>
  <fieldset>
    <legend>{{ label }}</legend>
    <ChoiceSelect v-model="brush" :label="t('paint.colour')" :options="Object.keys(colours).map((value) => ({ value, text: name(value) }))" />
    <div class="grid" :style="{ gridTemplateColumns: `repeat(${side}, 1.75rem)` }">
      <button
        v-for="(letter, i) in cells" :key="i" type="button" :style="{ background: colours[letter] }"
        :aria-label="t('paint.cell', { row: Math.floor(i / side) + 1, column: (i % side) + 1, colour: name(letter) })" @click="paint(i)"
      />
    </div>
    <ion-button fill="clear" @click="emit('update:modelValue', blankPicture())">{{ t('paint.clear') }}</ion-button>
  </fieldset>
</template>

<style scoped>
.grid { display: grid; gap: 1px; overflow-x: auto; }
button { width: 1.75rem; height: 1.75rem; border: 1px solid var(--ion-color-medium); padding: 0; }
</style>
