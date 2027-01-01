import { buildApp } from './app.ts';

const app = await buildApp({}, '');
console.log(JSON.stringify(app.swagger(), null, 2));
await app.close();
