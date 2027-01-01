// The Cloudflare controls in the admin portal. The token stays on the server and only admins reach these.
import * as game from '../../../packages/domain/src/index.ts';
import { audit, need } from './admin.ts';
import type { Call } from './store.ts';

const API = 'https://api.cloudflare.com/client/v4/zones/';

interface Reply { success?: boolean; result?: { value?: string } }

function cloudflare(call: Call, method: 'get' | 'post' | 'patch', path: string, body?: object): Reply | undefined {
  const token = call.env.CLOUDFLARE_API_TOKEN, zone = call.env.CLOUDFLARE_ZONE_ID;
  if (!token || !zone) return undefined;
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  const res = call.nk.httpRequest(API + encodeURIComponent(zone) + path, method, headers, body ? JSON.stringify(body) : '', 10000);
  const reply = (res.code === 200 ? JSON.parse(res.body) : {}) as Reply;
  if (!reply.success) throw Error(`Cloudflare refused the request (${res.code})`);
  return reply;
}

function read(call: Call): game.Edge {
  const reply = cloudflare(call, 'get', '/settings/security_level');
  return reply ? { connected: true, securityLevel: reply.result?.value ?? '' } : { connected: false };
}

export function status(call: Call): game.Edge {
  need(call, 'update', 'Site');
  return read(call);
}

export function change(call: Call, req: { underAttack?: unknown; purge?: unknown }): game.Edge {
  need(call, 'update', 'Site');
  if (!read(call).connected) throw Error('Cloudflare is not connected');
  if (typeof req.underAttack === 'boolean') {
    cloudflare(call, 'patch', '/settings/security_level', { value: req.underAttack ? 'under_attack' : 'medium' });
    audit(call, req.underAttack ? 'under attack mode on' : 'under attack mode off', 'edge');
  }
  if (req.purge === true) {
    cloudflare(call, 'post', '/purge_cache', { purge_everything: true });
    audit(call, 'cache purged', 'edge');
  }
  return read(call);
}
