// Entry point of the desktop app's background process.
import { startLocal } from './start.ts';
import { portVault, type Port } from './vault.ts';

const { parentPort } = process as unknown as { parentPort: Port };
const { AIWORLD_DATA: data = '.data/local', AIWORLD_WEB: web = '' } = process.env;

export const running = await startLocal({ data, web, env: process.env, vault: portVault(parentPort) });
parentPort.postMessage({ url: running.url, token: running.token });
