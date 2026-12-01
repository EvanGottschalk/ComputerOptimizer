import { DEFAULT_THEME, THEME_ATTRIBUTE, THEMES, type ThemeName } from '@config/ui_config';
import type { THEME_OPTIONS } from '@config/settings_defaults';

export type ThemePreference = (typeof THEME_OPTIONS)[number];

const LIGHT_QUERY = '(prefers-color-scheme: light)';

/** The theme to render on the server: "system" can only be resolved in the browser. */
export function serverTheme(pref: ThemePreference): ThemeName {
  return pref === 'system' ? DEFAULT_THEME : pref;
}

/** Resolves a preference in the browser ("system" follows Windows' light / dark setting). */
export function resolveTheme(pref: ThemePreference): ThemeName {
  if (pref !== 'system') return pref;
  return window.matchMedia(LIGHT_QUERY).matches ? 'light' : 'dark';
}

export function applyTheme(pref: ThemePreference): void {
  document.documentElement.setAttribute(THEME_ATTRIBUTE, resolveTheme(pref));
}

export const SYSTEM_THEME_QUERY = LIGHT_QUERY;

/**
 * Tiny inline script that runs before first paint. Only needed for "system": the server
 * already rendered an explicit Dark / Light choice. Only known theme names are applied.
 */
export function themeInitScript(pref: ThemePreference): string {
  if (pref !== 'system') return '';
  const names = JSON.stringify(Object.keys(THEMES));
  return `try{var t=window.matchMedia(${JSON.stringify(LIGHT_QUERY)}).matches?'light':'dark';if(${names}.indexOf(t)>-1)document.documentElement.setAttribute(${JSON.stringify(THEME_ATTRIBUTE)},t)}catch(e){}`;
}
