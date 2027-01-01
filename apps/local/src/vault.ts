// Keeps a secret the way this computer can: the desktop app encrypts it with the system's own store.
export interface Vault {
  /** Nothing when it cannot be stored safely; the key then lasts until the app closes. */
  seal(text: string): Promise<string | undefined>;
  open(sealed: string): Promise<string | undefined>;
}
export const noVault: Vault = { seal: () => Promise.resolve(undefined), open: () => Promise.resolve(undefined) };

export interface Port {
  postMessage(message: object): void;
  on(event: 'message', listener: (event: { data: { id: number; text?: string } }) => void): void;
}

/** Asks the app's main process, which is the only one that can reach the system's store. */
export function portVault(port: Port): Vault {
  const waiting = new Map<number, (text: string | undefined) => void>();
  let next = 0;
  port.on('message', ({ data }) => { waiting.get(data.id)?.(data.text); waiting.delete(data.id); });
  const ask = (vault: 'seal' | 'open', text: string) => new Promise<string | undefined>((done) => {
    const id = ++next;
    waiting.set(id, done);
    port.postMessage({ vault, id, text });
  });
  return { seal: (text) => ask('seal', text), open: (sealed) => ask('open', sealed) };
}
