import { app, BrowserWindow, session, shell } from 'electron';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Point the app at a server with --url=... or AIWORLD_URL; without one it runs the bundled, offline build.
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

function open() {
  const window = new BrowserWindow({ width: 420, height: 760, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  // Other sites open in the real browser; the window itself only follows our server and sign-in over HTTPS.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  // The bundled app checks the server address the player picked, and that server then becomes ours.
  window.webContents.on('will-navigate', (event, url) => {
    if (window.webContents.getURL().startsWith('file:')) home = new URL(url);
    else if (!ours(url) && !url.startsWith('https://')) event.preventDefault();
  });
  return server ? window.loadURL(home.href) : window.loadFile(bundled);
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((contents, permission, done) => done(allowed.has(permission) && ours(contents.getURL())));
  open();
  app.on('activate', () => BrowserWindow.getAllWindows().length || open());
});
app.on('window-all-closed', () => process.platform !== 'darwin' && app.quit());
