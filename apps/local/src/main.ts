// Entry point of the desktop app's background process.
import { startLocal } from './start.ts';
import { portVault, type Port } from './vault.ts';

const { parentPort } = process as unknown as { parentPort: Port };
const { AIWORLD_DATA: data = '.data/local', AIWORLD_WEB: web = '' } = process.env;

export const running = await startLocal({ data, web, env: process.env, vault: portVault(parentPort), version: process.env.AIWORLD_VERSION ?? '', logFile: process.env.AIWORLD_LOG ?? '' });
parentPort.postMessage({ url: running.url, token: running.token, offline: running.offline });
