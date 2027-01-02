// Reads a reply aloud with a voice installed on this device, so nothing is sent anywhere to be spoken.
import { useSpeechSynthesis } from '@vueuse/core';

export function useAloud(language: () => string) {
  return (text: string, as?: { pitch: number; rate: number }): void => {
    const voices = 'speechSynthesis' in globalThis ? speechSynthesis.getVoices() : [];
    const voice = voices.find((v) => v.localService && v.lang.startsWith(language()));
    if (voice) useSpeechSynthesis(text, { voice, lang: voice.lang, ...as }).speak();
  };
}
