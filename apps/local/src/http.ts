// The game rules expect a request that returns its answer directly, as it does inside the game server.
// Node's own worker threads and Atomics do this; the libraries that wrap them stop working once the app is bundled.
import { extname } from 'node:path';
import { MessageChannel, receiveMessageOnPort, Worker } from 'node:worker_threads';
import type { Http, Response } from './nk.ts';

// Beside this file, in the same form: .ts from source, .mjs in the built desktop app.
const worker = new Worker(new URL('./http-worker' + extname(import.meta.url), import.meta.url));
worker.unref();

export const http: Http = (url, method, headers, body, timeoutMs): Response => {
  const done = new Int32Array(new SharedArrayBuffer(4));
  const { port1, port2 } = new MessageChannel();
  worker.postMessage({ url, method, headers, body, timeoutMs, port: port2, done }, [port2]);
  // The worker gives up first; the margin only matters if the worker itself is gone.
  Atomics.wait(done, 0, 0, timeoutMs + 5000);
  const answer = receiveMessageOnPort(port1)?.message as Response | undefined;
  port1.close();
  return answer ?? { code: 503, body: '' };
};
