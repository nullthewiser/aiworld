// Runs in a worker thread, where the request can be awaited while the caller waits.
import { parentPort, type MessagePort } from 'node:worker_threads';
import type { Response } from './nk.ts';

export interface Job { url: string; method: string; headers: Record<string, string>; body: string; timeoutMs: number; port: MessagePort; done: Int32Array }

async function send({ url, method, headers, body, timeoutMs }: Job): Promise<Response> {
  try {
    const res = await fetch(url, { method: method.toUpperCase(), headers, signal: AbortSignal.timeout(timeoutMs), ...(body ? { body } : {}) });
    return { code: res.status, body: await res.text() };
  } catch {
    // Nothing is listening, or it took too long.
    return { code: 503, body: '' };
  }
}

parentPort?.on('message', (job: Job) => {
  void send(job).then((answer) => {
    job.port.postMessage(answer);
    Atomics.store(job.done, 0, 1);
    Atomics.notify(job.done, 0);
  });
});
