// Starts the local stack, creating random local secrets on first run.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';

const env = 'infra/stack/.env';
if (!existsSync(env)) {
  const secret = () => randomBytes(24).toString('hex');
  writeFileSync(env, `POSTGRES_PASSWORD=${secret()}\nGATEWAY_SECRET=${secret()}\nNAKAMA_SERVER_KEY=${secret()}\n`, { mode: 0o600 });
}
const args = process.argv.slice(2);
const compose = ['compose', '-f', 'infra/stack/compose.yaml', '--env-file', env];
const run = (cmd, a, extra = {}) => execFileSync(cmd, a, { stdio: 'inherit', env: { ...process.env, ...extra }, shell: process.platform === 'win32' });
if (args[0] === 'down') run('docker', [...compose, '--profile', 'telemetry', 'down']);
else {
  run('npm', ['run', 'build', '-w', 'apps/backend']);
  const telemetry = args.includes('--telemetry');
  run('docker', [...compose, ...(telemetry ? ['--profile', 'telemetry'] : []), 'up', '-d', '--build', '--wait'], telemetry ? { OTEL_ENDPOINT: 'http://telemetry:4317' } : {});
  console.log('Open http://localhost:8080' + (telemetry ? ' and Grafana at http://localhost:3001' : ''));
}
