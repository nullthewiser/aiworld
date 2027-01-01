// A browser for the tests: happy-dom supplies window, document and storage. The network and timers stay Node's,
// because every test file shares one process and other projects' tests talk to real local servers.
import { GlobalRegistrator } from '@happy-dom/global-registrator';

const kept = ['fetch', 'Request', 'Response', 'Headers', 'AbortController', 'AbortSignal', 'Blob', 'FormData', 'URL', 'URLSearchParams',
  'ReadableStream', 'TransformStream', 'WritableStream', 'TextEncoder', 'TextDecoder', 'TextDecoderStream', 'TextEncoderStream',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'performance', 'crypto', 'WebSocket', 'Event', 'EventTarget'] as const;

if (!GlobalRegistrator.isRegistered) {
  const global = globalThis as unknown as Record<string, unknown>;
  const node = kept.map((name) => [name, global[name]] as const);
  GlobalRegistrator.register({ url: 'http://localhost/' });
  for (const [name, value] of node) if (value) global[name] = value;
}
