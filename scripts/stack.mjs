// Starts the local stack, creating random local secrets on first run.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';

const env = 'infra/stack/.env';
const names = ['POSTGRES_PASSWORD', 'GATEWAY_SECRET', 'NAKAMA_SERVER_KEY', 'NAKAMA_SESSION_KEY', 'NAKAMA_REFRESH_KEY', 'NAKAMA_HTTP_KEY', 'NAKAMA_CONSOLE_PASSWORD', 'NAKAMA_CONSOLE_KEY', 'GRAFANA_PASSWORD', 'GRAFANA_DB_PASSWORD'];
// Adds any secret the file does not have yet.
const current = existsSync(env) ? readFileSync(env, 'utf8') : '';
const missing = names.filter((n) => !current.includes(n + '=')).map((n) => `${n}=${randomBytes(32).toString('hex')}\n`).join('');
if (missing) appendFileSync(env, missing, { mode: 0o600 });
const args = process.argv.slice(2);
const compose = ['compose', '-f', 'infra/stack/compose.yaml', '--env-file', env];
const run = (cmd, a, extra = {}) => execFileSync(cmd, a, { stdio: 'inherit', env: { ...process.env, ...extra }, shell: process.platform === 'win32' });
if (args[0] === 'down') run('docker', [...compose, '--profile', 'telemetry', 'down']);
else {
  run('npm', ['run', 'build', '-w', 'apps/backend']);
  const telemetry = args.includes('--telemetry');
  run('docker', [...compose, ...(telemetry ? ['--profile', 'telemetry'] : []), 'up', '-d', '--build', '--wait'], telemetry ? { OTEL_ENDPOINT: 'http://telemetry:4317' } : {});
  console.log("Open http://localhost:8080" + (telemetry ? " and Grafana at http://localhost:3001" : ""));
}
