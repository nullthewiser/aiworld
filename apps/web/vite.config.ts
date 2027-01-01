import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// Relative paths so the same build loads in Electron and Capacitor.
export default defineConfig({ base: './', plugins: [vue()] });
