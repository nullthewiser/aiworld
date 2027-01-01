// Which server ("world") this app plays on: the community platform, or one on your own network.
import ipaddr from 'ipaddr.js';

/** Plain HTTP is only for your own machine and home network; everything else has to be HTTPS. */
function privateHost(host: string): boolean {
  if (host === 'localhost' || host.endsWith('.local')) return true;
  return ipaddr.IPv4.isValidFourPartDecimal(host) && ['loopback', 'private'].includes(ipaddr.IPv4.parse(host).range());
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
  // 127.0.0.1 is the desktop app's own game on this computer.
  return location.protocol === 'file:' || location.origin.startsWith('http://127.0.0.1:') || location.origin === 'https://localhost' || location.origin === 'capacitor://localhost';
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
