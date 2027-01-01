import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { browser, bundled, join, resume, serverAddress, type Browser } from '../src/servers.ts';

const app = (protocol: string, origin: string, answers = true) => {
  const opened: string[] = [];
  const web: Browser = {
    location: { protocol, origin, assign: (url: string | URL) => { opened.push(String(url)); } },
    fetch: () => answers ? Promise.resolve(new Response()) : Promise.reject(new Error('unreachable')),
  };
  return { web, opened };
};

describe('choosing a server', () => {
  it('takes HTTPS anywhere and plain HTTP only on your own network', () => {
    assert.equal(serverAddress(' town.example '), 'https://town.example/');
    assert.equal(serverAddress('https://town.example/some/page?x=1'), 'https://town.example/');
    for (const home of ['localhost:8080', '127.0.0.1:8080', '10.0.0.5', '192.168.1.20:8080', '172.16.0.1', '172.31.9.9', 'media-pc.local:8080']) {
      assert.equal(serverAddress(`http://${home}`), `http://${home}/`, home);
    }
    for (const no of ['', 'http://town.example', 'http://8.8.8.8', 'http://172.15.0.1', 'http://172.32.0.1', 'http://192.169.0.1', 'http://a.b.c.d', 'ftp://192.168.1.1', 'https://me:secret@town.example', 'https://']) {
      assert.equal(serverAddress(no), undefined, no);
    }
  });

  it('knows the copy inside the apps from a page a server sent', () => {
    assert.equal(bundled({ protocol: 'file:', origin: 'null' }), true);
    assert.equal(bundled({ protocol: 'https:', origin: 'https://localhost' }), true);
    assert.equal(bundled({ protocol: 'capacitor:', origin: 'capacitor://localhost' }), true);
    assert.equal(bundled({ protocol: 'http:', origin: 'http://localhost:8080' }), false);
  });

  it('opens a server that answers, and stays put otherwise', async () => {
    const yes = app('file:', 'null');
    assert.equal(await join('https://town.example/', yes.web), true);
    assert.deepEqual(yes.opened, ['https://town.example/']);
    const no = app('file:', 'null', false);
    assert.equal(await join('https://town.example/', no.web), false);
    assert.deepEqual(no.opened, []);
  });

  it('goes back to the last server only from inside an app', async () => {
    assert.equal(await resume('https://town.example/', app('file:', 'null').web), true);
    assert.equal(await resume('', app('file:', 'null').web), false);
    assert.equal(await resume('https://town.example/', app('https:', 'https://town.example').web), false);
    assert.equal(browser.location, globalThis.location);
    await assert.rejects(browser.fetch('http://127.0.0.1:1/'), TypeError);
  });
});
