import en from './messages/en.ts';
import es from './messages/es.ts';
import fr from './messages/fr.ts';

// English defines the keys; the other languages must match it.
export const messages: Record<'en' | 'es' | 'fr', typeof en> = { en, es, fr };
