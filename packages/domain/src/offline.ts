// Working offline is the player's choice. Free online services are used unless they choose it.
import rules from '../rules/offline.json' with { type: 'json' };

/** What stops working offline, as keys the screens translate. */
export const offlineStops: readonly string[] = rules.stops;

// Anything not on this computer counts, including other computers at home: they are reached over a network.
export const onThisComputer = (url: string): boolean => /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?(\/|$)/.test(url);
