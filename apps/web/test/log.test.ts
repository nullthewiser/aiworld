import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { levelFrom, logger, watch, type Entry } from '../src/log.ts';

const make = (level: Entry['level'] = 'debug', keep?: number) => {
  const written: Entry[] = [];
  const log = logger({ level, write: (e) => written.push(e), screen: () => 'world', now: () => new Date(0), ...(keep ? { keep } : {}) });
  return { log, written };
};

describe('screen log', () => {
  it('says nothing quieter than asked', () => {
    const { log, written } = make('warn');
    log.debug('a');
    log.info('b');
    log.warn('c');
    log.error('d');
    assert.deepEqual(written.map((e) => e.level), ['warn', 'error']);
  });
  it('is quiet by default, fuller while recording, and as asked', () => {
    assert.deepEqual([levelFrom('', false), levelFrom('', true), levelFrom('?log=debug', false), levelFrom('?log=loud', false)], ['warn', 'info', 'debug', 'warn']);
  });
  it('counts repeats, adds where and when, and leaves secrets out', () => {
    const { log, written } = make();
    for (let i = 0; i < 3; i++) log.warn('net', 'refused key sk-abcdefghijklmnopqrstuvwxyz123456\nagain');
    assert.equal(written.length, 1);
    assert.deepEqual([written[0]?.repeats, written[0]?.screen, written[0]?.at], [2, 'world', '1970-01-01T00:00:00.000Z']);
    const text = String(written[0]?.text);
    assert.deepEqual([text.includes('sk-abc'), text.includes('\n')], [false, false]);
    log.error('net', 'refused');
    log.warn('net', new TypeError('bad'));
    assert.deepEqual(written.slice(1).map((e) => e.text), ['refused', 'TypeError: bad']);
  });
  it('keeps only the newest', () => {
    const { log } = make('info', 2);
    ['a', 'b', 'c'].forEach((event) => { log.info(event); });
    assert.deepEqual(log.recent().map((e) => e.event), ['b', 'c']);
    const quiet = logger({ level: 'info', write: () => undefined });
    quiet.info('x');
    assert.equal(quiet.recent()[0]?.screen, '');
  });
  it('records what nothing else caught', () => {
    const { log, written } = make();
    const handlers = new Map<string, (e: unknown) => unknown>();
    watch({ addEventListener: ((name: string, f: (e: unknown) => void) => { handlers.set(name, f); }) as Window['addEventListener'] }, log);
    handlers.get('error')?.({ error: new Error('boom') });
    handlers.get('error')?.({ message: 'script failed' });
    handlers.get('unhandledrejection')?.({ reason: 'no' });
    assert.deepEqual(written.map((e) => [e.event, e.text]), [['uncaught', 'Error: boom'], ['uncaught', 'script failed'], ['unhandled', 'no']]);
  });
});

describe('app log', () => {
  it('writes to the console and to a recording', async () => {
    location.hash = '#/world/x';
    const { log, sendLogsTo } = await import('../src/app-log.ts');
    const seen: string[] = [];
    const warn = console.warn;
    console.warn = (line: string) => { seen.push(line); };
    sendLogsTo((e) => seen.push(e.event));
    log.warn('test', 'x');
    sendLogsTo(undefined);
    console.warn = warn;
    assert.deepEqual(seen, ['[test] x', 'test']);
    assert.equal(log.recent()[0]?.screen, 'world');
  });
  it('names no screen when there is none', async () => {
    const { log, sendLogsTo } = await import('../src/app-log.ts');
    const seen: string[] = [];
    const error = console.error;
    console.error = () => undefined;
    sendLogsTo((e) => seen.push(e.screen));
    location.hash = '';
    log.error('where', 'nowhere');
    sendLogsTo(undefined);
    console.error = error;
    assert.deepEqual(seen, ['']);
  });
});
