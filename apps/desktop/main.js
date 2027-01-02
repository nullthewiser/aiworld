import { app, BrowserWindow, contentTracing, crashReporter, dialog, safeStorage, session, shell, utilityProcess } from 'electron';
import log from 'electron-log/main.js';
import updater from 'electron-updater';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Point the app at a server with --url=... or AIWORLD_URL; without one it runs the game on this computer,
// using a local AI model. If that cannot start, the bundled offline build is shown.
// --smoke starts the game on this computer and quits: 0 when it answered. The release build checks itself with it.
const smoke = process.argv.includes('--smoke');
const server = process.argv.find((a) => a.startsWith('--url='))?.slice('--url='.length) ?? process.env.AIWORLD_URL;
const bundled = app.isPackaged
  ? `${process.resourcesPath}/web/index.html`
  : fileURLToPath(new URL('../web/dist/index.html', import.meta.url));
let home = new URL(server ?? pathToFileURL(bundled).href);

// Camera, microphone, location and notifications are granted to our own pages only.
const allowed = new Set(['geolocation', 'media', 'notifications']);
const ours = (url) => {
  const u = new URL(url);
  return u.protocol === home.protocol && u.host === home.host;
};

// API keys are encrypted by the system (Windows DPAPI, macOS Keychain, a Linux keyring), or not stored at all.
function vault({ vault: what, text }) {
  const safe = safeStorage.isEncryptionAvailable() && safeStorage.getSelectedStorageBackend?.() !== 'basic_text';
  if (!safe) return undefined;
  try {
    return what === 'seal' ? safeStorage.encryptString(text).toString('base64') : safeStorage.decryptString(Buffer.from(text, 'base64'));
  } catch {
    // Sealed on another computer or by another user: the key has to be typed again.
    return undefined;
  }
}

// A newer release is fetched from GitHub and installed when the app is closed. Only for the Windows installer and
// the Linux AppImage: stores and Steam update their own copies, and macOS needs a signed build first.
function update() {
  const ours = app.isPackaged && !process.windowsStore && !process.env.SteamAppId;
  if (!ours || (process.platform !== 'win32' && !process.env.APPIMAGE)) return;
  updater.autoUpdater.logger = log;
  updater.autoUpdater.checkForUpdatesAndNotify().catch((error) => log.error(`could not check for a newer version: ${error.message}`));
}

/** Whether the player has Work offline on, as the local game last said. */
let offline = false;

/** The game in its own process, so a slow model never freezes the window. */
let local;
function startLocal() {
  const script = fileURLToPath(new URL('./local/main.mjs', import.meta.url));
  const web = fileURLToPath(new URL('./', pathToFileURL(bundled)));
  // What the game says goes into a log file a player can send when asking for help.
  const env = { ...process.env, AIWORLD_DATA: app.getPath('userData'), AIWORLD_WEB: web, AIWORLD_VERSION: app.getVersion(), AIWORLD_LOG: log.transports.file.getFile().path };
  const child = utilityProcess.fork(script, [], { env, stdio: 'pipe' });
  child.stdout?.on('data', (data) => log.info(String(data).trimEnd()));
  child.stderr?.on('data', (data) => log.error(String(data).trimEnd()));
  return new Promise((resolve) => {
    child.on('message', async (message) => {
      if (message.vault) return child.postMessage({ id: message.id, text: vault(message) });
      const { url, token } = message;
      offline = message.offline;
      // Only this window holds the key to the local game.
      await session.defaultSession.cookies.set({ url, name: 'aiworld_local', value: token, httpOnly: true, sameSite: 'strict' });
      resolve(url);
    });
    child.on('exit', (code) => {
      if (code) log.error(`the game stopped with code ${code}`);
      // Say so, rather than quietly showing the demo as if the saved game were gone.
      if (code && !smoke) dialog.showErrorBox('AIWorld', `The game on this computer could not start. Your saved game has not been changed. It is in ${app.getPath('userData')}. If game.json is damaged, a copy ending in .kept is beside it; move game.json away to start again.`);
      resolve(undefined);
    });
  });
}

const onThisComputer = (url) => new URL(url).protocol === 'file:' || new URL(url).hostname === '127.0.0.1';

function open() {
  const window = new BrowserWindow({ width: 420, height: 760, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  // Other sites open in the real browser; the window itself only follows our server and sign-in over HTTPS.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  // The bundled app checks the server address the player picked, and that server then becomes ours.
  window.webContents.on('will-navigate', (event, url) => {
    if (onThisComputer(window.webContents.getURL())) home = new URL(url);
    else if (!ours(url) && !url.startsWith('https://')) event.preventDefault();
  });
  const page = server ? home.href : local;
  return page ? window.loadURL(page) : window.loadFile(bundled);
}

// One copy at a time: two would overwrite each other's saved game.
const only = app.requestSingleInstanceLock();
if (!only) app.quit();
app.on('second-instance', () => BrowserWindow.getAllWindows()[0]?.focus());

// A crash leaves a dump on this computer, named in the log so a player can attach it.
crashReporter.start({ uploadToServer: false });

// AIWORLD_TRACE=30 records what the app does for 30 seconds (300 at most), to a file only this computer holds.
async function trace(seconds) {
  await contentTracing.startRecording({ included_categories: ['*'] });
  await sleep(Math.min(seconds, 300) * 1000);
  log.info(`trace written to ${await contentTracing.stopRecording(join(app.getPath('userData'), 'trace.json'))}`);
}

// A window or helper that dies is written to the log a player can send; nothing is uploaded.
app.on('render-process-gone', (_event, _contents, { reason, exitCode }) => log.error(`a window stopped: ${reason} (${exitCode})`));
app.on('child-process-gone', (_event, { type, reason, exitCode }) => log.error(`${type} stopped: ${reason} (${exitCode})`));

if (only) app.whenReady().then(async () => {
  log.info(`AIWorld ${app.getVersion()} started`);
  log.info(`crash dumps are kept in ${app.getPath('crashDumps')}`);
  const seconds = Number(process.env.AIWORLD_TRACE);
  if (seconds > 0) trace(seconds).catch((error) => log.error(`could not record a trace: ${error.message}`));
  session.defaultSession.setPermissionRequestHandler((contents, permission, done) => done(allowed.has(permission) && ours(contents.getURL())));
  if (!server) {
    local = await startLocal();
    if (local) home = new URL(local);
  }
  if (smoke) return app.exit(local ? 0 : 1);
  open();
  // The check is a call to the internet, so Work offline stops it.
  if (local && !offline) update();
  app.on('activate', () => BrowserWindow.getAllWindows().length || open());
});
app.on('window-all-closed', () => process.platform !== 'darwin' && app.quit());
