// Page metadata consumed by the Next.js `metadata` and `viewport` exports in src/app/layout.tsx.
import { APP_NAME } from './app_config';

// Short name. Appears as the suffix on browser tabs.
export const SITE_NAME = APP_NAME;

// Default page title shown in the browser tab.
export const SITE_TITLE = APP_NAME;

// Title template for child pages. `%s` is replaced with the page's own title,
// e.g. "Clean Up" becomes "Clean Up | ComputerOptimizer".
export const SITE_TITLE_TEMPLATE = `%s | ${SITE_NAME}`;

export const SITE_DESCRIPTION =
  'Safely free up disk space and speed up your computer, right from your browser.';

// The app is local-only and must never be indexed.
export const SITE_ROBOTS = { index: false, follow: false } as const;

// Browser chrome tint + native control scheme. Dark is the default theme (Plan 1, §6).
export const SITE_THEME_COLOR = '#121821'; // Matches THEMES.dark.background in ui_config.ts.
export const SITE_COLOR_SCHEME: 'dark' | 'light' | 'normal' | 'dark light' | 'light dark' =
  'dark light';

export const SITE_VIEWPORT_WIDTH = 'device-width';
export const SITE_VIEWPORT_INITIAL_SCALE = 1;

export const SITE_LANG = 'en';
