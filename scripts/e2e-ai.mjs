// Browser tests with a real model. Usage: npm run test:e2e:ai [config file]
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const config = process.argv[2] ?? (existsSync('ai.config.json') ? 'ai.config.json' : 'ai.config.ollama.json');
const env = { ...process.env, E2E_AI_CONFIG: config };
const run = (command, args) => spawnSync(process.platform === 'win32' ? command + '.cmd' : command, args, { stdio: 'inherit', env }).status ?? 1;
process.exit(run('npx', ['turbo', 'run', 'e2e']) || run('npm', ['exec', '-w', '@creature/web', '--', 'playwright', 'test', '-c', 'playwright.ai.config.ts']));
