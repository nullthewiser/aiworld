import en from './messages/en';
import es from './messages/es';
import fr from './messages/fr';

// English defines the keys; the other languages must match it.
export const messages: Record<'en' | 'es' | 'fr', typeof en> = { en, es, fr };
