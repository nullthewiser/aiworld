// What others see of someone who posts or does jobs: their own description, and what they have earned by finishing.
import rules from '../rules/market.json' with { type: 'json' };
import { words } from './market.ts';

export interface Profile { headline: string; skills: string; stars: number; ratings: number }

export const newProfile = (): Profile => ({ headline: '', skills: '', stars: 0, ratings: 0 });

export const describeProfile = (profile: Profile, given: { headline?: unknown; skills?: unknown }): Profile => ({
  ...profile,
  headline: words(given.headline, rules.headlineMost, 'headline'),
  skills: words(given.skills, rules.skillsMost, 'skills'),
});

export const addReview = (profile: Profile, stars: number): Profile => ({ ...profile, stars: profile.stars + stars, ratings: profile.ratings + 1 });
