// The game as the desktop app runs it on your own computer. Prints where it is.
// The model must be another process, as Ollama is: the rules wait for it without letting anything else run.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startLocal } from '../../local/src/start.ts';

const run = await startLocal({
  data: mkdtempSync(join(tmpdir(), 'aiworld-local-')),
  web: fileURLToPath(new URL('../dist', import.meta.url)),
  env: { AIWORLD_AI_URL: process.env.AI_URL },
  port: 0,
});
process.stdout.write(`${JSON.stringify({ url: run.url, token: run.token })}\n`);
