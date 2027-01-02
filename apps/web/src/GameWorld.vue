<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import { townFile, type Scene } from '@creature/domain';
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
// A town the player loaded, kept on this device. Anything wrong with it means the standard town.
function chosen(): { places: Place[]; scenery?: Prop[] } | undefined {
  try {
    const saved = localStorage.getItem(KEY);
    return saved ? townFile(JSON.parse(saved)) : undefined;
  } catch {
    return undefined;
  }
}
const own = chosen();
const { places, scenery = [] } = own ?? structuredClone<{ places: Place[]; scenery?: Prop[] }>(level);

async function use(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(townFile(JSON.parse(await file.text()))));
    location.reload();
  } catch {
    problem.value = t('town.refused');
  }
}
function standard() {
  localStorage.removeItem(KEY);
  location.reload();
}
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
  town = await createTown(element, { places, scenery, models, editing, drawn: () => { element.dataset.ready = 'true'; } });
  watch(() => props.scene, (scene) => { if (scene) town?.setScene(scene); }, { immediate: true });
  watch(() => props.characters, (list) => {
    void town?.setCast(list.map((c) => ({ ...c, look: (looks as Record<string, Look>)[c.species ?? ''] })));
  }, { immediate: true, deep: true });
});
onUnmounted(() => town?.dispose());
</script>

<template>
  <div ref="host" role="img" aria-label="Town" />
  <details>
    <summary>{{ t('town.build') }}</summary>
    <p>{{ t('town.how') }}</p>
    <p><a href="?edit">{{ t('town.edit') }}</a></p>
    <label for="town-file">{{ t('town.load') }}
      <input id="town-file" type="file" accept="application/json,.json" @change="use" />
    </label>
    <button v-if="own" type="button" @click="standard">{{ t('town.standard') }}</button>
    <p role="status">{{ problem }}</p>
  </details>
  <button v-if="editing" @click="save">Download town.json (click a place, drag the arrows)</button>
</template>
