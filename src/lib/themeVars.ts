import { CSS_VAR_PREFIX, FONTS, THEMES, type ThemeName } from '@config/ui_config';

const toKebab = (key: string) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/**
 * Turns a theme from config/ui_config.ts into CSS custom properties, e.g.
 * { textMuted: '#8a93a8' } -> { '--co-text-muted': '#8a93a8' }.
 * Fonts are included as --co-font-sans / --co-font-mono.
 */
export function themeVars(theme: ThemeName): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [key, value] of Object.entries(THEMES[theme])) {
    vars[`${CSS_VAR_PREFIX}${toKebab(key)}`] = value;
  }
  for (const [key, value] of Object.entries(FONTS)) {
    vars[`${CSS_VAR_PREFIX}font-${toKebab(key)}`] = value;
  }
  return vars;
}
