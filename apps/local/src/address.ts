// Where a provider is. Only plain names fill the gaps, and a key never travels unencrypted beyond your own network.
import ipaddr from 'ipaddr.js';
import { addressParts, catalogue } from '../../../packages/domain/src/index.ts';

const PART = /^[a-z0-9][a-z0-9-]{0,62}$/;

const nearby = (host: string) => host === 'localhost' || (ipaddr.isValid(host) && ['loopback', 'private', 'uniqueLocal'].includes(ipaddr.process(host).range()));

function checked(url: string): string {
  const parsed = URL.canParse(url) ? new URL(url) : undefined;
  const safe = parsed?.protocol === 'https:' || (parsed?.protocol === 'http:' && nearby(parsed.hostname.replace(/^\[|\]$/g, '')));
  if (!safe) throw new Error('use an https address, or http on your own computer or network');
  return url.endsWith('/') ? url.slice(0, -1) : url;
}

export function address(provider: string, fields: Record<string, string> = {}, url = ''): string {
  const entry = catalogue[provider];
  if (!entry) throw new Error('choose one of the listed providers');
  // Cloud addresses are fixed: a typed one would send your key somewhere else.
  if (entry.kind === 'cloud') return entry.url;
  if (entry.kind !== 'platform') return checked(url || entry.url);
  return addressParts(entry.url).reduce((done, part) => {
    const value = fields[part] ?? '';
    if (!PART.test(value)) throw new Error(`enter the ${part}`);
    return done.replace(`{${part}}`, value);
  }, entry.url);
}
