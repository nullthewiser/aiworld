// Negative tests against the running stack: connections without the right identity must fail.
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const docker = (...args) => {
  try { return { ok: true, out: execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }; }
  catch (e) { return { ok: false, out: String(e.stdout) + String(e.stderr) }; }
};
// curl from inside a service network, optionally mounting another service's certificate.
const curl = (network, url, cert) => docker('run', '--rm', '--network', `aiworld_${network}`,
  ...(cert ? ['--user', '0', '-v', `aiworld_c-${cert}:/c:ro`] : []), 'curlimages/curl:latest', '-sk', '--max-time', '5',
  ...(cert ? ['--cert', '/c/tls.crt', '--key', '/c/tls.key'] : []), '-o', '/dev/null', '-w', '%{http_code}', url);

const refused = (what, r) => { assert.ok(!r.ok, `${what} should be refused, got ${r.out}`); console.log('refused:', what); };
const allowed = (what, r) => { assert.ok(r.ok, `${what} should connect: ${r.out}`); console.log('allowed:', what); };

refused('identity without a certificate', curl('app', 'https://identity:8443/auth/health'));
refused('identity with a certificate it does not list (traefik)', curl('app', 'https://identity:8443/auth/health', 'traefik'));
allowed('identity with the gateway certificate', curl('app', 'https://identity:8443/auth/health', 'gateway'));
refused('gateway without a certificate', curl('edge', 'https://gateway:8443/health'));
allowed('gateway with the Traefik certificate', curl('edge', 'https://gateway:8443/health', 'traefik'));
refused('identity over plain HTTP', curl('app', 'http://identity:8080/auth/health'));
refused('Nakama HTTP API from the network', curl('app', 'http://nakama:7350/healthcheck'));
refused('Nakama gRPC from the network', curl('app', 'http://nakama:7349/'));
refused('Nakama sidecar without a certificate', curl('app', 'https://nakama:9443/'));

const psql = (conn) => docker('run', '--rm', '--network', 'aiworld_data', '-e', 'PGPASSWORD=wrong', 'postgres:16-alpine', 'psql', conn, '-c', 'select 1');
for (const mode of ['disable', 'require']) {
  const r = psql(`host=postgres user=nakama dbname=nakama sslmode=${mode}`);
  assert.ok(!r.ok && /pg_hba|certificate/.test(r.out), `database sslmode=${mode}: ${r.out}`);
  console.log(`refused: database with sslmode=${mode} and no client certificate`);
}
console.log('zero trust checks passed');
