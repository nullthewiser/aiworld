import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import license from 'rollup-plugin-license';
import vue from '@vitejs/plugin-vue';

// Relative paths so the same build loads in Electron and Capacitor.
// The licence texts of exactly what is built in travel with the app.
export default defineConfig({
  base: './',
  plugins: [vue()],
  build: {
    rolldownOptions: {
      plugins: [license({ thirdParty: { output: fileURLToPath(new URL('./dist/licences-app.txt', import.meta.url)), includePrivate: false } })],
    },
  },
});
