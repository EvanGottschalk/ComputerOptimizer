import { THEME_ATTRIBUTE, THEME_STORAGE_KEY, THEMES } from '@config/ui_config';

/**
 * Tiny inline script that runs before first paint and applies a saved theme, so a user who
 * picked Light never sees a flash of Dark. Only known theme names are accepted.
 */
export function themeInitScript(): string {
  const names = JSON.stringify(Object.keys(THEMES));
  return `try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(${names}.indexOf(t)>-1)document.documentElement.setAttribute(${JSON.stringify(THEME_ATTRIBUTE)},t)}catch(e){}`;
}
