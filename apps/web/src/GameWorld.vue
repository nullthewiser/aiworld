<script setup lang="ts">
import { onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import { fromTiled, toTiled, townFile, type Scene, type TownFile } from '@creature/domain';
import { useI18n } from 'vue-i18n';
import looks from './characters.json';
import level from '../../../levels/town.json';
import type { Look } from './actor';
import { createTown, type Place, type Prop, type Town } from './town';

const props = defineProps<{ characters: { id: string; place?: string; color?: string; species?: string; size?: number }[]; scene?: Scene }>();
const host = ref<HTMLDivElement>();
const editing = new URLSearchParams(location.search).has('edit');
const { t } = useI18n();
const KEY = 'aiworld.town';
const problem = ref('');
const enterVr = shallowRef<() => Promise<void>>();
// A town the player loaded, kept on this device. Anything wrong with it means the standard town.
function chosen(): TownFile | undefined {
  try {
    const saved = localStorage.getItem(KEY);
    return saved ? townFile(JSON.parse(saved)) : undefined;
  } catch {
    return undefined;
  }
}
const own = chosen();
const { places, scenery = [], ground } = own ?? structuredClone<{ places: Place[]; scenery?: Prop[]; ground?: string }>(level);

async function use(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  try {
    const read = JSON.parse(await file.text()) as object;
    // A map from the Tiled editor has layers; a town file does not.
    localStorage.setItem(KEY, JSON.stringify('layers' in read ? fromTiled(read) : townFile(read)));
    location.reload();
  } catch {
    problem.value = t('town.refused');
  }
}
// Towns shipped with the game, checked the same way as one a player loads.
const gallery = ['square', 'garden'];
async function visit(id: string) {
  const file = await (await fetch(`${import.meta.env.BASE_URL}towns/${id}.json`)).json() as object;
  localStorage.setItem(KEY, JSON.stringify(townFile(file)));
  location.reload();
}
function standard() {
  localStorage.removeItem(KEY);
  location.reload();
}
// Files in public/models are served as they are, so a .gltf finds its textures beside it.
const models = `${import.meta.env.BASE_URL}models/`;
let town: Town | undefined;

function download(name: string, content: object) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' }));
  a.download = name;
  a.click();
}
const current = (): TownFile => ({ places, scenery, ...(ground ? { ground } : {}) });

onMounted(async () => {
  if (!host.value) return;
  const element = host.value;
  town = await createTown(element, { places, scenery, ground, models, editing, drawn: () => { element.dataset.ready = 'true'; }, vr: (enter) => { enterVr.value = enter; } });
  watch(() => props.scene, (scene) => { if (scene) town?.setScene(scene); }, { immediate: true });
  watch(() => props.characters, (list) => {
    void town?.setCast(list.map((c) => ({ ...c, look: (looks as Record<string, Look>)[c.species ?? ''] })));
  }, { immediate: true, deep: true });
});
onUnmounted(() => town?.dispose());
</script>

<template>
  <div ref="host" role="img" aria-label="Town" />
  <button v-if="enterVr" type="button" @click="enterVr()">{{ t('town.vr') }}</button>
  <details>
    <summary>{{ t('town.build') }}</summary>
    <p>{{ t('town.how') }}</p>
    <p><a href="?edit">{{ t('town.edit') }}</a></p>
    <label for="town-file">{{ t('town.load') }}
      <input id="town-file" type="file" accept="application/json,.json,.tmj" @change="use" />
    </label>
    <button type="button" @click="download('town.tmj', toTiled(current()))">{{ t('town.tiled') }}</button>
    <p>{{ t('town.gallery') }}</p>
    <button v-for="id in gallery" :key="id" type="button" @click="visit(id)">{{ t('town.named.' + id) }}</button>
    <button v-if="own" type="button" @click="standard">{{ t('town.standard') }}</button>
    <p role="status">{{ problem }}</p>
  </details>
  <button v-if="editing" @click="download('town.json', current())">Download town.json (click a place, drag the arrows)</button>
</template>

<style scoped>
summary { padding: 0.5rem 0; }
</style>
