import { app, BrowserWindow } from 'electron';
import { fileURLToPath } from 'node:url';

const page = app.isPackaged
  ? `${process.resourcesPath}/web/index.html`
  : fileURLToPath(new URL('../web/dist/index.html', import.meta.url));
const open = () => new BrowserWindow({ width: 420, height: 760 }).loadFile(page);

app.whenReady().then(() => {
  open();
  app.on('activate', () => BrowserWindow.getAllWindows().length || open());
});
app.on('window-all-closed', () => process.platform !== 'darwin' && app.quit());
