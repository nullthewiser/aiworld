import { buildApp } from './app.ts';

const app = await buildApp();
await app.listen({ port: Number(process.env.PORT ?? 8080), host: '0.0.0.0' });
