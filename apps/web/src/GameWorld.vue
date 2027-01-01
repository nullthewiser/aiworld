<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import type { ActionName } from '@creature/core';
import type { Scene } from '@creature/domain';
import level from '../../../levels/town.json';
import { createTown, type Town } from './town';

const props = defineProps<{ action?: ActionName; scene?: Scene; color?: string }>();
const host = ref<HTMLDivElement>();
const editing = new URLSearchParams(location.search).has('edit');
const places = structuredClone(level.places);
let town: Town | undefined;

function save() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ places }, null, 2)], { type: 'application/json' }));
  a.download = 'town.json';
  a.click();
}

onMounted(async () => {
  if (!host.value) return;
  const element = host.value;
  town = await createTown(element, { places, editing, target: () => props.action, drawn: () => { element.dataset.ready = 'true'; } });
  watch(() => props.scene, (scene) => { if (scene) town?.setScene(scene); }, { immediate: true });
  watch(() => props.color, (color) => { town?.setColor(color ?? '#6b4226'); }, { immediate: true });
});
onUnmounted(() => town?.dispose());
</script>

<template>
  <div ref="host" role="img" aria-label="Town" />
  <button v-if="editing" @click="save">Download town.json (click a place, drag the arrows)</button>
</template>
