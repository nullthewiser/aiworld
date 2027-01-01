<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import type { Scene } from '@creature/domain';
import looks from './characters.json';
import level from '../../../levels/town.json';
import type { Look } from './actor';
import { createTown, type Place, type Prop, type Town } from './town';

const props = defineProps<{ place?: string; scene?: Scene; color?: string; species?: string }>();
const host = ref<HTMLDivElement>();
const editing = new URLSearchParams(location.search).has('edit');
const { places, scenery = [] } = structuredClone(level) as { places: Place[]; scenery?: Prop[] };
// Files in public/models are served as they are, so a .gltf finds its textures beside it.
const models = `${import.meta.env.BASE_URL}models/`;
let town: Town | undefined;

function save() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ places, scenery }, null, 2)], { type: 'application/json' }));
  a.download = 'town.json';
  a.click();
}

onMounted(async () => {
  if (!host.value) return;
  const element = host.value;
  town = await createTown(element, { places, scenery, models, editing, target: () => props.place, drawn: () => { element.dataset.ready = 'true'; } });
  watch(() => props.scene, (scene) => { if (scene) town?.setScene(scene); }, { immediate: true });
  watch(() => props.species, (species) => { void town?.setLook((looks as Record<string, Look>)[species ?? '']); }, { immediate: true });
  watch(() => props.color, (color) => { town?.setColor(color ?? '#6b4226'); }, { immediate: true });
});
onUnmounted(() => town?.dispose());
</script>

<template>
  <div ref="host" role="img" aria-label="Town" />
  <button v-if="editing" @click="save">Download town.json (click a place, drag the arrows)</button>
</template>
