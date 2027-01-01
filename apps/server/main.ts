import { buildApp } from './app.ts';

export const app = await buildApp();
const { PORT = '8080' } = process.env;
await app.listen({ port: Number(PORT), host: '0.0.0.0' });
