<script setup lang="ts">
// Shows a picture kept as one letter for each square.
import { picture } from '@creature/domain';

defineProps<{ art: string; label: string }>();
const { side, colours } = picture;
</script>

<template>
  <svg class="art" :viewBox="`0 0 ${side} ${side}`" role="img" :aria-label="label" shape-rendering="crispEdges">
    <rect v-for="(letter, i) in Array.from(art)" :key="i" :x="i % side" :y="Math.floor(i / side)" width="1" height="1" :fill="colours[letter]" />
  </svg>
</template>

<style scoped>
.art { display: block; width: 10rem; height: 10rem; border: 1px solid var(--ion-color-medium); }
</style>
