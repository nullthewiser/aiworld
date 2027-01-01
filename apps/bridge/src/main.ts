import { buildApp } from './app.ts';
import { settings } from './env.ts';

const { tokens, adminToken, host, port } = settings(process.env);
export const app = await buildApp(tokens, adminToken);
await app.listen({ host, port });
