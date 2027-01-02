// Auto-detected from the device; the player can change any of it in Settings.
import { useStorage } from '@vueuse/core';
import { detectLocality } from '@creature/domain';

const auto = detectLocality(navigator.language, Intl.DateTimeFormat().resolvedOptions().timeZone);
const defaults = { ...auto, weather: true, offline: false, notify: false, speak: false, perf: false, plain: false, server: '', servers: [] as string[] };

// Kept on this device. The library copes with blocked or damaged storage.
export const settings = useStorage('settings', defaults, undefined, { mergeDefaults: true, listenToStorageChanges: false }).value;
