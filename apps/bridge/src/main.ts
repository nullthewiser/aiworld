import { buildApp } from './app.ts';

// BRIDGE_WORLDS is "name:secret,name:secret". No defaults: secrets must be set.
const tokens = Object.fromEntries((process.env.BRIDGE_WORLDS ?? '').split(',').filter(Boolean).map((p) => p.split(':')));
const app = await buildApp(tokens, process.env.BRIDGE_ADMIN_TOKEN ?? '');
await app.listen({ host: process.env.HOST ?? '127.0.0.1', port: Number(process.env.PORT ?? 8095) });
