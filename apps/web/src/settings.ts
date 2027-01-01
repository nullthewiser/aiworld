// Auto-detected from the device; the player can change any of it in Settings.
import { reactive, watch } from 'vue';
import { detectLocality } from '@creature/domain';

const auto = detectLocality(navigator.language, Intl.DateTimeFormat().resolvedOptions().timeZone);
type Saved = Partial<typeof auto & { weather: boolean; notify: boolean; server: string; servers: string[] }>;

/** What was saved on this device; nothing when storage is blocked or holds something else. */
export function saved(storage: Pick<Storage, 'getItem'>): Saved {
  try { return JSON.parse(String(storage.getItem('settings'))) as Saved; } catch { return {}; }
}
export function keep(storage: Pick<Storage, 'setItem'>, value: Saved): void {
  try { storage.setItem('settings', JSON.stringify(value)); } catch { /* storage unavailable: lasts until closed */ }
}

const device = { getItem: (k: string) => localStorage.getItem(k), setItem: (k: string, v: string) => { localStorage.setItem(k, v); } };
export const settings = reactive({ ...auto, weather: true, notify: false, server: '', servers: [] as string[], ...saved(device) });
watch(settings, () => { keep(device, settings); });
