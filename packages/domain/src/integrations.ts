// What can be plugged in, what it costs whom, and whether it works yet. Only 'ready' may be offered as working.
import list from '../rules/integrations.json' with { type: 'json' };

export interface Integration { id: string; name: string; group: 'talk' | 'world'; pays: 'free' | 'provider' | 'us'; state: 'ready' | 'partial' | 'planned' }
export const integrations = list as Integration[];
