// The window rules, checked against a stand-in for Electron.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { join } from 'node:path';
import { after, describe, it } from 'mocha';

// The module is loaded once, so its exports forward to whichever stand-in the running test set up.
const fake = `
const now = (name) => new Proxy(function () {}, { get: (_, key) => globalThis.electron[name][key], construct: (_, args) => new (globalThis.electron[name])(...args) });
export const app = now('app'), BrowserWindow = now('BrowserWindow'), session = now('session'), shell = now('shell'), utilityProcess = now('utilityProcess'), dialog = now('dialog'), safeStorage = now('safeStorage'), crashReporter = now('crashReporter'), contentTracing = now('contentTracing');
`;
// The log library writes real files, so a stand-in keeps the lines.
const fakeLog = `
export default { info: (line) => globalThis.lines.push(['info', line]), error: (line) => globalThis.lines.push(['error', line]), transports: { file: { getFile: () => ({ path: '/logs/main.log' }) } } };
`;
// The updater only records that it was asked.
const fakeUpdater = `
export default { autoUpdater: { checkForUpdatesAndNotify: () => { globalThis.checks += 1; return globalThis.updateFails ? Promise.reject(new Error('no network')) : Promise.resolve(); } } };
`;
const stands = { electron: ['electron:fake', fake], 'electron-log/main.js': ['electron:log', fakeLog], 'electron-updater': ['electron:updater', fakeUpdater] };
registerHooks({
  resolve: (specifier, context, next) => (stands[specifier] ? { url: stands[specifier][0], shortCircuit: true } : next(specifier, context)),
  load: (url, context, next) => {
    const found = Object.values(stands).find(([name]) => name === url);
    return found ? { format: 'module', source: found[1], shortCircuit: true } : next(url, context);
  },
});

/** Starts the app once with the given settings and returns everything it did. */
// Reversible, and refuses what it did not seal, like the system's key store.
const safeStorage = {
  isEncryptionAvailable: () => true, getSelectedStorageBackend: () => globalThis.backend,
  encryptString: (text) => Buffer.from('x' + text),
  decryptString: (data) => {
    if (data[0] !== 120) throw new Error('not ours');
    return data.toString().slice(1);
  },
};

// Stand-ins that note what was asked of the crash reporter and the tracer.
const recorders = (done) => ({
  crashReporter: { start: (options) => { done.crashes = options; } },
  contentTracing: {
    startRecording: (options) => (globalThis.traceFails ? Promise.reject(new Error('busy')) : Promise.resolve(done.traced.push(options))),
    stopRecording: (path) => Promise.resolve(done.traced.push(path) && path),
  },
});

async function start({ tag, argv = [], env, packaged = false, platform = process.platform, local, second = false }) {
  const crash = { code: second === 'crash' ? 1 : 0 };
  const done = { windows: [], opened: [], quit: 0, loaded: [], granted: undefined, app: {}, forked: [], cookies: [], errors: [], focused: [], answers: [], say: undefined, streams: [], lines: [], traced: [] };
  globalThis.lines = done.lines;
  class BrowserWindow {
    static all = [];
    static getAllWindows() { return BrowserWindow.all; }
    focus() { done.focused.push(true); }
    constructor(options) {
      done.options = options;
      const on = {};
      this.webContents = { getURL: () => this.url, setWindowOpenHandler: (f) => { on.open = f; }, on: (name, f) => { on[name] = f; } };
      this.on = on;
      done.windows.push(this);
      BrowserWindow.all.push(this);
    }
    loadURL(url) { this.url = url; done.loaded.push(url); }
    loadFile(file) { this.url = 'file://' + file; done.loaded.push(file); }
  }
  globalThis.electron = {
    BrowserWindow,
    // The background process either reports where the local game is listening, or stops.
    utilityProcess: {
      fork: (script, args, options) => {
        done.forked.push(options.env);
        const stream = () => ({ on: (name, f) => { done.streams.push(f); } });
        return {
          stdout: stream(), stderr: stream(),
          postMessage: (message) => { done.answers.push(message); },
          on: (name, f) => {
            if (name === 'message') done.say = f;
            if (name === (local ? 'message' : 'exit')) queueMicrotask(() => f(local ?? crash.code));
          },
        };
      },
    },
    safeStorage,
    ...recorders(done),
    dialog: { showErrorBox: (title, text) => { done.errors.push(text); } },
    app: { requestSingleInstanceLock: () => second !== true, getPath: () => '/data', getVersion: () => '9.9.9', isPackaged: packaged, whenReady: () => Promise.resolve(), on: (name, f) => { done.app[name] = f; }, quit: () => { done.quit++; }, exit: (code) => { done.exited = code; } },
    session: { defaultSession: { setPermissionRequestHandler: (f) => { done.granted = f; }, cookies: { set: async (c) => { done.cookies.push(c); } } } },
    shell: { openExternal: (url) => { done.opened.push(url); } },
  };
  const before = { argv: process.argv, url: process.env.AIWORLD_URL, resources: process.resourcesPath, platform: process.platform };
  process.argv = ['electron', '.', ...argv];
  if (env) process.env.AIWORLD_URL = env;
  process.resourcesPath = '/res';
  Object.defineProperty(process, 'platform', { value: platform });
  try {
    await import('../main.js?' + tag);
    await new Promise((resolve) => { setImmediate(resolve); });
    done.app['window-all-closed']();
  } finally {
    process.argv = before.argv;
    if (before.url === undefined) delete process.env.AIWORLD_URL; else process.env.AIWORLD_URL = before.url;
    process.resourcesPath = before.resources;
    Object.defineProperty(process, 'platform', { value: before.platform });
  }
  return { ...done, all: BrowserWindow.all };
}

// Follows a link to another server: whether the window was held back, and whether that server gets notifications.
function visit(app, url) {
  let stopped = false, allowed;
  app.windows[0].on['will-navigate']({ preventDefault: () => { stopped = true; } }, url);
  app.granted({ getURL: () => url }, 'notifications', (yes) => { allowed = yes; });
  return [stopped, allowed];
}

describe('desktop window', () => {
  it('keeps to our server, sandboxed, and sends other sites to the real browser', async () => {
    const app = await start({ tag: 'url', argv: ['--url=https://town.example'], platform: 'linux' });
    assert.deepEqual(app.loaded, ['https://town.example/']);
    assert.deepEqual(app.options.webPreferences, { sandbox: true, contextIsolation: true, nodeIntegration: false });
    const { on } = app.windows[0];
    assert.deepEqual(on.open({ url: 'https://elsewhere.example' }), { action: 'deny' });
    assert.deepEqual(on.open({ url: 'http://elsewhere.example' }), { action: 'deny' });
    assert.deepEqual(app.opened, ['https://elsewhere.example']);
    const blocked = (url) => { let stopped = false; on['will-navigate']({ preventDefault: () => { stopped = true; } }, url); return stopped; };
    assert.equal(blocked('https://town.example/x'), false);
    assert.equal(blocked('https://sign-in.example'), false);
    assert.equal(blocked('http://elsewhere.example'), true);
    assert.equal(app.quit, 1);
  });
  it('grants camera, microphone, location and notifications to our pages only', async () => {
    const app = await start({ tag: 'perm', env: 'http://home.local:8080' });
    const ask = (url, permission) => { let answer; app.granted({ getURL: () => url }, permission, (yes) => { answer = yes; }); return answer; };
    assert.equal(ask('http://home.local:8080/', 'geolocation'), true);
    assert.equal(ask('http://home.local:8080/', 'midi'), false);
    assert.equal(ask('https://elsewhere.example/', 'media'), false);
  });
  it('follows the server picked inside the bundled app, which then gets the same permissions', async () => {
    const app = await start({ tag: 'pick' });
    assert.deepEqual(visit(app, 'http://192.168.1.20:8080/'), [false, true]);
  });
  it('opens the bundled app without a server, and again on activate when all windows are gone', async () => {
    const app = await start({ tag: 'offline', platform: 'darwin' });
    assert.ok(app.loaded[0].replaceAll('\\', '/').endsWith('web/dist/index.html'));
    assert.equal(app.quit, 0);
    app.app.activate();
    assert.equal(app.windows.length, 1);
    app.all.length = 0;
    app.app.activate();
    assert.equal(app.windows.length, 2);
    const packaged = await start({ tag: 'packaged', packaged: true });
    assert.deepEqual(packaged.loaded, ['/res/web/index.html']);
  });
  it('runs the game on this computer, and only its own window holds the key', async () => {
    const app = await start({ tag: 'local', local: { url: 'http://127.0.0.1:47615/', token: 't' } });
    assert.deepEqual(app.loaded, ['http://127.0.0.1:47615/']);
    assert.equal(app.forked[0].AIWORLD_DATA, '/data');
    assert.deepEqual(app.cookies, [{ url: 'http://127.0.0.1:47615/', name: 'aiworld_local', value: 't', httpOnly: true, sameSite: 'strict' }]);
    assert.deepEqual(visit(app, 'http://192.168.1.20:8080/'), [false, true]);
  });
});

describe('desktop app on this computer', () => {
  it('keeps to one copy, bringing the first window forward', async () => {
    const first = await start({ tag: 'first' });
    first.app['second-instance']();
    assert.equal(first.focused.length, 1);
    first.all.length = 0;
    first.app['second-instance']();
    const extra = await start({ tag: 'extra', second: true });
    // Quits at once, and again when the stand-in closes its (no) windows.
    assert.deepEqual([extra.quit, extra.windows.length], [2, 0]);
  });
  it('can check that the game starts, and quit saying whether it did', async () => {
    const good = await start({ tag: 'smoke-good', argv: ['--smoke'], local: { url: 'http://127.0.0.1:1/', token: 't' } });
    assert.deepEqual([good.exited, good.windows.length], [0, 0]);
    const bad = await start({ tag: 'smoke-bad', argv: ['--smoke'], second: 'crash' });
    assert.deepEqual([bad.exited, bad.errors, bad.windows.length], [1, [], 0]);
  });
  it('says so when the local game cannot start, and shows the offline build', async () => {
    const app = await start({ tag: 'crash', second: 'crash' });
    assert.match(app.errors[0], /saved game has not been changed/);
    assert.ok(app.loaded[0].replaceAll('\\', '/').endsWith('web/dist/index.html'));
  });
});

describe('the log file', () => {
  it('takes what the game says, and that it stopped', async () => {
    const app = await start({ tag: 'log', second: 'crash' });
    assert.equal(app.forked[0].AIWORLD_LOG, '/logs/main.log');
    assert.equal(app.forked[0].AIWORLD_VERSION, '9.9.9');
    app.streams[0](Buffer.from('ready\n'));
    app.streams[1](Buffer.from('broke\n'));
    for (const line of [['info', 'AIWorld 9.9.9 started'], ['error', 'the game stopped with code 1'], ['info', 'ready'], ['error', 'broke']])
      assert.ok(app.lines.some(([level, text]) => level === line[0] && text === line[1]), line[1]);
  });
});

describe('keys kept by the desktop app', () => {
  it('seals and opens them with the system store, and not at all without a real one', async () => {
    const app = await start({ tag: 'vault', local: { url: 'http://127.0.0.1:1/', token: 't' } });
    const ask = async (what, text) => { await app.say({ vault: what, id: 1, text }); return app.answers.at(-1).text; };
    globalThis.backend = 'gnome_libsecret';
    const sealed = await ask('seal', 'k');
    assert.notEqual(sealed, 'k');
    assert.equal(await ask('open', sealed), 'k');
    assert.equal(await ask('open', Buffer.from('other').toString('base64')), undefined);
    globalThis.backend = 'basic_text';
    assert.equal(await ask('seal', 'k'), undefined);
  });
});

describe('looking for a newer version', () => {
  const up = { url: 'http://127.0.0.1:47615/', token: 't' };
  const checks = async (tag, options) => {
    globalThis.checks = 0;
    const app = await start({ tag, packaged: true, platform: 'win32', local: up, ...options });
    return { asked: globalThis.checks, app };
  };
  after(() => { delete globalThis.updateFails; delete process.env.SteamAppId; delete process.env.APPIMAGE; });

  it('asks once from the installed Windows app and the AppImage', async () => {
    assert.equal((await checks('up-win')).asked, 1);
    process.env.APPIMAGE = '/apps/AIWorld.AppImage';
    assert.equal((await checks('up-appimage', { platform: 'linux' })).asked, 1);
    delete process.env.APPIMAGE;
  });
  it('does not ask while working offline, unpackaged, elsewhere or under Steam', async () => {
    assert.equal((await checks('up-offline', { local: { ...up, offline: true } })).asked, 0);
    assert.equal((await checks('up-dev', { packaged: false })).asked, 0);
    assert.equal((await checks('up-deb', { platform: 'linux' })).asked, 0);
    assert.equal((await checks('up-mac', { platform: 'darwin' })).asked, 0);
    process.env.SteamAppId = '480';
    assert.equal((await checks('up-steam')).asked, 0);
    delete process.env.SteamAppId;
  });
  it('writes a failed check to the log and carries on', async () => {
    globalThis.updateFails = true;
    const { app } = await checks('up-fail');
    assert.deepEqual(app.lines.at(-1), ['error', 'could not check for a newer version: no network']);
    assert.equal(app.windows.length, 1);
  });
});

describe('a window or helper that stops', () => {
  it('is written to the log', async () => {
    const app = await start({ tag: 'gone', local: { url: 'http://127.0.0.1:47615/', token: 't' } });
    app.app['render-process-gone'](undefined, undefined, { reason: 'crashed', exitCode: 5 });
    app.app['child-process-gone'](undefined, { type: 'GPU', reason: 'killed', exitCode: 9 });
    assert.deepEqual(app.lines.slice(-2), [['error', 'a window stopped: crashed (5)'], ['error', 'GPU stopped: killed (9)']]);
  });
});

describe('crashes and traces', () => {
  const up = { url: 'http://127.0.0.1:47615/', token: 't' };
  after(() => { delete process.env.AIWORLD_TRACE; delete globalThis.traceFails; });

  it('keeps crash dumps on this computer and records nothing unless asked', async () => {
    const app = await start({ tag: 'dumps', local: up });
    assert.deepEqual(app.crashes, { uploadToServer: false });
    assert.deepEqual(app.traced, []);
    assert.ok(app.lines.some(([, text]) => text === 'crash dumps are kept in /data'));
  });
  it('records a trace for as long as asked, into the game’s folder', async () => {
    process.env.AIWORLD_TRACE = '0.001';
    const app = await start({ tag: 'trace', local: up });
    while (!app.lines.some(([, text]) => text.startsWith('trace written'))) await new Promise(setImmediate);
    assert.deepEqual(app.traced, [{ included_categories: ['*'] }, join('/data', 'trace.json')]);
  });
  it('says when a trace cannot be recorded', async () => {
    process.env.AIWORLD_TRACE = '1';
    globalThis.traceFails = true;
    const app = await start({ tag: 'trace-fail', local: up });
    assert.ok(app.lines.some(([level, text]) => level === 'error' && text === 'could not record a trace: busy'));
  });
});
