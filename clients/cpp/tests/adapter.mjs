// Runs the PC example against a stand-in server, so the real network adapter is exercised.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { promisify } from 'node:util';

const run = promisify(execFile);
const program = process.argv[2];
const server = createServer((req, res) => {
  if (req.url === '/auth/connect/token') return res.end('{"access_token":"t0ken"}');
  assert.equal(req.headers.authorization, 'Bearer t0ken');
  res.end('{"username":"ann","coins":50,"pets":[{"name":"Willow","species":"fox"}]}');
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const address = `http://127.0.0.1:${server.address().port}`;
const env = { ...process.env, AIWORLD_KEY_ID: 'id', AIWORLD_KEY_SECRET: 'secret', no_proxy: '127.0.0.1' };

try {
  const { stdout } = await run(program, [address], { env });
  assert.equal(stdout.replaceAll('\r', ''), 'ann has 50 coins\n- Willow the fox\n');
} finally {
  server.close();
}
await assert.rejects(run(program, [address], { env }), (error) => error.stdout.includes('the server did not answer'));
