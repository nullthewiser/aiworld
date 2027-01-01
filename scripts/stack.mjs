// Starts the local stack, creating random local secrets on first run.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';

const env = 'infra/stack/.env';
const args = process.argv.slice(2);
const names = ['POSTGRES_PASSWORD', 'NAKAMA_DB_PASSWORD', 'IDENTITY_DB_PASSWORD', 'GATEWAY_SECRET', 'NAKAMA_SERVER_KEY', 'NAKAMA_SESSION_KEY', 'NAKAMA_REFRESH_KEY', 'NAKAMA_HTTP_KEY', 'NAKAMA_CONSOLE_PASSWORD', 'NAKAMA_CONSOLE_KEY', 'GRAFANA_PASSWORD', 'GRAFANA_DB_PASSWORD', 'AI_KEY_SECRET'];
// Adds any secret the file does not have yet.
const current = existsSync(env) ? readFileSync(env, 'utf8') : '';
const missing = names.filter((n) => !current.includes(n + '=')).map((n) => `${n}=${randomBytes(32).toString('hex')}\n`).join('');
if (missing) appendFileSync(env, missing, { mode: 0o600 });
const compose = ['compose', '-f', 'infra/stack/compose.yaml', '--env-file', env];
// Extra compose file, for example to add a proxy or CA to the image builds.
if (process.env.STACK_OVERRIDE) compose.splice(3, 0, '-f', process.env.STACK_OVERRIDE);
// --public: Let's Encrypt certificates and production settings (needs DOMAIN and ACME_EMAIL).
if (args.includes('--public')) compose.splice(3, 0, '-f', 'infra/stack/compose.prod.yaml');
const run = (cmd, a, extra = {}) => execFileSync(cmd, a, { stdio: 'inherit', env: { ...process.env, ...extra }, shell: process.platform === 'win32' });
if (args[0] === 'down') run('docker', [...compose, '--profile', 'telemetry', 'down']);
else {
  run('npm', ['run', 'build', '-w', 'apps/backend']);
  const telemetry = args.includes('--telemetry');
  run('docker', [...compose, ...(telemetry ? ['--profile', 'telemetry'] : []), 'up', '-d', '--build', '--wait'], telemetry ? { OTEL_ENDPOINT: 'https://otel:4318' } : {});
  console.log("Open " + (args.includes('--public') ? `https://${process.env.DOMAIN}` : "http://localhost:8080") + (telemetry ? " and Grafana at http://localhost:3001" : ""));
}
