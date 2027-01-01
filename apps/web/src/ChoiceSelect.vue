<script setup lang="ts">
import { IonItem, IonSelect, IonSelectOption } from '@ionic/vue';

// A labelled drop-down, so every screen offers choices the same way.
defineProps<{ label: string; modelValue: string; options: { value: string; text: string }[] }>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
</script>

<template>
  <ion-item>
    <ion-select :label="label" :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)">
      <ion-select-option v-for="o in options" :key="o.value" :value="o.value">{{ o.text }}</ion-select-option>
    </ion-select>
  </ion-item>
</template>
