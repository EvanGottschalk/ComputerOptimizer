// Safety ratings: the core vocabulary of the app (Plan 1, §2.4).
// Labels/descriptions live in ui_text.ts (SAFETY_TEXT); colours in ui_config.ts (THEMES).

export const SAFETY_LEVELS = ['safe', 'review', 'protected'] as const;
export type Safety = (typeof SAFETY_LEVELS)[number];
