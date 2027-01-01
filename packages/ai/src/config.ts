import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRouter, type AiConfig, type Router } from './router.ts';

export const repoRoot = resolve(import.meta.dirname, '../../..');

// AI_CONFIG_JSON (inline) or AI_CONFIG (file path, or "off"). Default: ai.config.json if present.
export function routerFromEnv(): Router | null {
  if (process.env.AI_CONFIG === 'off') return null;
  const file = resolve(repoRoot, process.env.AI_CONFIG ?? 'ai.config.json');
  const fromFile = () => (existsSync(file) || process.env.AI_CONFIG ? readFileSync(file, 'utf8') : '');
  const json = [process.env.AI_CONFIG_JSON].find(Boolean) ?? fromFile();
  if (!json) return null;
  return createRouter(JSON.parse(json) as AiConfig, { usageFile: resolve(repoRoot, process.env.AI_USAGE_FILE ?? '.data/usage.json') });
}
