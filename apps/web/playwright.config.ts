import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  use: { baseURL: 'http://localhost:8099', launchOptions: { executablePath: process.env.CHROMIUM_PATH } },
  webServer: { command: 'node ../server/main.ts', env: { PORT: '8099', AI_CONFIG: process.env.E2E_AI_CONFIG ?? 'off', ...(process.env.E2E_AI_CONFIG ? {} : { AI_CONFIG_JSON: '' }) }, url: 'http://localhost:8099/api/state' },
});
