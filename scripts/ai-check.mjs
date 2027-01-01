// Calls every configured provider once. Paid providers will charge a very small amount.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRouter } from '../packages/ai/src/router.ts';

const file = resolve(process.argv[2] ?? process.env.AI_CONFIG ?? 'ai.config.json');
const config = JSON.parse(readFileSync(file, 'utf8'));
let working = 0;
for (const provider of config.providers) {
  const router = createRouter({ timeoutMs: config.timeoutMs, providers: [provider] });
  const reply = await router.ask('Reply with one word: hello');
  if (reply) working++;
  console.log(`${reply ? 'ok  ' : 'FAIL'} ${provider.name} (${provider.model})${reply ? '' : ': ' + router.status()[0].blockedBy}`);
}
process.exit(working ? 0 : 1);
