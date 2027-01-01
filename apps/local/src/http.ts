// The one request this computer makes for the rules: to the model. It is awaited, so the game stays responsive.
import type { Response } from './nk.ts';

export type Send = (url: string, method: string, headers: Record<string, string>, body: string, timeoutMs: number) => Response | Promise<Response>;

export const send: Send = async (url, method, headers, body, timeoutMs) => {
  try {
    const res = await fetch(url, { method: method.toUpperCase(), headers, signal: AbortSignal.timeout(timeoutMs), ...(body ? { body } : {}) });
    return { code: res.status, body: await res.text() };
  } catch {
    // Nothing is listening, or it took too long.
    return { code: 503, body: '' };
  }
};
