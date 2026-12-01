import { CSS_VAR_PREFIX, THEME_ATTRIBUTE, THEMES, TOKENS, type ThemeName } from '@config/ui_config';

const toKebab = (key: string) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const varName = (key: string) => `${CSS_VAR_PREFIX}${toKebab(key)}`;

/** { textMuted: '#8a93a8' } -> { '--co-text-muted': '#8a93a8' } */
export function toCssVars(tokens: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(tokens).map(([k, v]) => [varName(k), v]));
}

/** Colour variables for one theme. */
export function themeVars(theme: ThemeName): Record<string, string> {
  return toCssVars(THEMES[theme]);
}

const block = (selector: string, vars: Record<string, string>) =>
  `${selector}{${Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(';')}}`;

/**
 * The full stylesheet of design tokens: layout/type tokens on :root, and one colour block per
 * theme keyed on the theme attribute. Switching theme is then just changing that attribute.
 */
export function themeCss(): string {
  const themes = (Object.keys(THEMES) as ThemeName[]).map((name) =>
    block(`:root[${THEME_ATTRIBUTE}="${name}"]`, themeVars(name)),
  );
  return [block(':root', toCssVars(TOKENS)), ...themes].join('\n');
}
