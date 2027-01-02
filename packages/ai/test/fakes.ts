// A pretend model server per test, closed afterwards, and a provider that points at it.
import { afterEach } from 'mocha';
import type { Provider } from '../src/router.ts';
import { fakeLlm } from '../../../scripts/fake-llm.mjs';

const open: { close(): void }[] = [];
afterEach(() => { for (const server of open.splice(0)) server.close(); });

export async function fake(options: Parameters<typeof fakeLlm>[0] = {}) {
  const f = fakeLlm(options);
  open.push(f.server);
  return { url: await f.listen(), seen: f.seen };
}

export const provider = (name: string, baseURL = 'http://localhost:1/v1', extra: Partial<Provider> = {}): Provider =>
  ({ name, baseURL, model: 'm', inputPerM: 1, outputPerM: 1, ...extra });
