// Auto-detected from the device; the player can change any of it in Settings.
import { reactive, watch } from 'vue';
import { detectLocality } from '@creature/domain';

const auto = detectLocality(navigator.language, Intl.DateTimeFormat().resolvedOptions().timeZone);
let saved: Partial<typeof auto & { weather: boolean }> = {};
try { saved = JSON.parse(localStorage.getItem('settings') ?? '{}') as typeof saved; } catch { /* storage unavailable */ }

export const settings = reactive({ ...auto, weather: true, ...saved });
watch(settings, () => { try { localStorage.setItem('settings', JSON.stringify(settings)); } catch { /* ignore */ } });
