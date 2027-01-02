<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import { fromTiled, toTiled, townFile, type Scene, type TownFile } from '@creature/domain';
import { useI18n } from 'vue-i18n';
import { useIntervalFn, useTimeoutFn } from '@vueuse/core';
import looks from './characters.json';
import level from '../../../levels/town.json';
import { save } from './download.ts';
import type { Look } from './actor';
import { call } from './api';
import { createTown, type Place, type Prop, type Town } from './town';
import { chip, plan } from './perf';
import { session, type Sink } from './perf-session';
import { log, sendLogsTo } from './app-log';
import { settings } from './settings';

const props = defineProps<{ characters: { id: string; place?: string; color?: string; species?: string; size?: number; mood?: string; power?: number; name?: string }[]; scene?: Scene; worn?: Record<string, number> }>();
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
const gallery = ['square', 'garden', 'harbour'];
async function visit(id: string) {
  const file = await (await fetch(`${import.meta.env.BASE_URL}towns/${id}.json`)).json() as object;
  localStorage.setItem(KEY, JSON.stringify(townFile(file)));
  location.reload();
}
// What players built together stands in everyone's town.
async function builtProps(): Promise<Prop[]> {
  try {
    const { entries } = await call('commons_list', { collection: 'projects' });
    return entries.filter((e) => e.status === 'built').map((e) => {
      const { model, size } = built[String(e.fields.what)] ?? { model: 'packs/kenney-play/flag.glb', size: 2 };
      return { model, size, x: Number(e.fields.x), z: Number(e.fields.z) };
    });
  } catch {
    return [];
  }
}
const built: Record<string, { model: string; size: number }> = {
  fountain: { model: 'packs/kenney-city/pavement-fountain.glb', size: 2 }, grove: { model: 'packs/kenney-city/grass-trees.glb', size: 2 },
  house: { model: 'packs/kenney-city/building-small-a.glb', size: 2 }, flag: { model: 'packs/kenney-play/flag.glb', size: 2 },
};
const whereabouts = computed(() => props.characters.flatMap((c) => (c.name && c.place ? [{ name: c.name, place: c.place }] : [])));
function standard() {
  localStorage.removeItem(KEY);
  location.reload();
}
// Files in public/models are served as they are, so a .gltf finds its textures beside it.
const models = `${import.meta.env.BASE_URL}models/`;
let town: Town | undefined;
const perf = plan(location.search, import.meta.env.VITE_BENCH as string | undefined, settings.perf);
let recording: ReturnType<typeof session> | undefined;
let sink: Sink | undefined;
async function record(): Promise<ReturnType<typeof session> | undefined> {
  if (!perf.record) return undefined;
  const gpu = chip(document.createElement('canvas'));
  // OpenTelemetry is only loaded by those who record.
  const { exporter } = await import('./otel');
  const out = exporter(new URL('bff/telemetry', document.baseURI).href, { gpu, agent: navigator.userAgent });
  sendLogsTo(out.say);
  sink = out;
  return session({ plan: perf, machine: window as object, gpu, places: places.map((p) => p.name), sink, now: () => performance.timeOrigin + performance.now(), log: (line) => { log.info('perf.bench', line); console.info(line); } });
}
function saveReport() {
  if (recording) download('aiworld-performance.json', recording.report());
}
// A benchmark walks its own crowd round the town, then writes what it saw.
let walk = (): void => undefined;
const turns = useIntervalFn(() => { walk(); }, 3000, { immediate: false });
const finish = useTimeoutFn(() => {
  turns.pause();
  (window as { aiworldBench?: unknown }).aiworldBench = recording?.finish();
}, () => perf.seconds * 1000, { immediate: false });
function bench(run: ReturnType<typeof session>) {
  let turn = 0;
  walk = () => {
    void town?.setCast(run.characters(turn++).map((c) => ({ ...c, look: (looks as Record<string, Look>)[c.species] })));
  };
  walk();
  turns.resume();
  finish.start();
}

const download = (name: string, content: object) => { save(name, JSON.stringify(content, null, 2)); };
const current = (): TownFile => ({ places, scenery, ...(ground ? { ground } : {}) });

onMounted(async () => {
  if (!host.value) return;
  const element = host.value;
  recording = await record();
  town = await createTown(element, { places, scenery: [...scenery, ...(await builtProps())], ground, models, editing, plain: settings.plain, drawn: () => { element.dataset.ready = 'true'; }, vr: (enter) => { enterVr.value = enter; }, probe: recording?.probe });
  watch(() => props.scene, (scene) => { if (scene) town?.setScene(scene); }, { immediate: true });
  watch(() => props.worn, (levels) => { town?.setUse(levels ?? {}); }, { immediate: true });
  if (recording && perf.bench) {
    bench(recording);
    return;
  }
  watch(() => props.characters, (list) => {
    void town?.setCast(list.map((c) => {
      const look = (looks as Record<string, Look>)[c.species ?? ''];
      // Standing about, they show how they feel.
      return { ...c, look: look && { ...look, idle: look.moods?.[c.mood ?? ''] ?? look.idle } };
    }));
  }, { immediate: true, deep: true });
});
onUnmounted(() => {
  sendLogsTo(undefined);
  void sink?.stop();
  town?.dispose();
});
</script>

<template>
  <div ref="host" role="img" aria-label="Town" />
  <!-- The same thing in words, for anyone who cannot see the picture. -->
  <ul v-if="whereabouts.length" aria-live="polite">
    <li v-for="who in whereabouts" :key="who.name">{{ t('town.isAt', { name: who.name, place: t('mind.place.' + who.place) }) }}</li>
  </ul>
  <button v-if="perf.record" type="button" @click="saveReport">{{ t('perf.download') }}</button>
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
