// Which server ("world") this app plays on: the community platform, or one on your own network.

// The address ranges reserved for your own machine and home network: first number, then the second's limits.
const HOME = [[127, 0, 255], [10, 0, 255], [192, 168, 168], [172, 16, 31]] as const;

/** Plain HTTP is only for your own machine and home network; everything else has to be HTTPS. */
function privateHost(host: string): boolean {
  if (host === 'localhost' || host.endsWith('.local')) return true;
  const parts = host.split('.').map(Number);
  const [a = NaN, b = NaN] = parts;
  return parts.length === 4 && parts.every(Number.isInteger) && HOME.some(([first, low, high]) => a === first && b >= low && b <= high);
}

/** What someone typed, as the server's address; nothing when it may not be used. */
export function serverAddress(typed: string): string | undefined {
  const text = typed.trim();
  if (text === '') return undefined;
  try {
    const url = new URL(text.includes('://') ? text : `https://${text}`);
    const safe = url.protocol === 'https:' || (url.protocol === 'http:' && privateHost(url.hostname));
    return safe && url.username === '' && url.password === '' ? `${url.origin}/` : undefined;
  } catch {
    return undefined;
  }
}

/** True for the copy that ships inside the desktop and phone apps, which can be pointed anywhere. */
export function bundled(location: Pick<Location, 'protocol' | 'origin'>): boolean {
  return location.protocol === 'file:' || location.origin === 'https://localhost' || location.origin === 'capacitor://localhost';
}

export interface Browser { location: Pick<Location, 'protocol' | 'origin' | 'assign'>; fetch: typeof fetch }

/** Opens the chosen server, if it answers; otherwise stays here so another can be picked. */
export async function join(address: string, web: Browser): Promise<boolean> {
  try {
    await web.fetch(`${address}bff/user`, { mode: 'no-cors', signal: AbortSignal.timeout(4000) });
  } catch {
    return false;
  }
  web.location.assign(address);
  return true;
}

/** The apps go straight to the server chosen last time. A page served by a server stays where it is. */
export async function resume(address: string, web: Browser): Promise<boolean> {
  return address !== '' && bundled(web.location) && await join(address, web);
}

export const browser: Browser = { get location() { return globalThis.location; }, fetch: (input, init) => globalThis.fetch(input, init) };
