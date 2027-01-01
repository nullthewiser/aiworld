<script setup lang="ts">
// Real streets from OpenStreetMap via OpenFreeMap tiles and MapLibre.
import { onMounted, onUnmounted, ref } from 'vue';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const props = defineProps<{ latitude: number; longitude: number }>();
const host = ref<HTMLDivElement>();
let map: maplibregl.Map | undefined;
onMounted(() => {
  if (!host.value) return;
  map = new maplibregl.Map({ container: host.value, style: 'https://tiles.openfreemap.org/styles/liberty', center: [props.longitude, props.latitude], zoom: 13, pitch: 45 });
});
onUnmounted(() => map?.remove());
</script>

<template><div ref="host" style="height: 300px" /></template>
