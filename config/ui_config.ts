// Design tokens and layout configuration for the UI.
// Phase 0 seeds the theme palette + fonts; Phase 1 expands this into the full design system
// (radii, spacing, motion, sidebar items, breakpoints).
//
// How it is consumed: src/lib/themeVars.ts turns the active theme into CSS custom properties
// (prefixed with CSS_VAR_PREFIX) that src/app/layout.tsx sets on <html>. src/app/globals.css
// maps those variables onto Tailwind theme tokens (bg-background, text-muted, ...).

export const CSS_VAR_PREFIX = '--co-';

export type ThemeName = 'dark' | 'light';

// Dark is the default theme (Plan 1, §6).
export const DEFAULT_THEME: ThemeName = 'dark';

// Attribute on <html> that records the active theme, for theme-specific CSS.
export const THEME_ATTRIBUTE = 'data-theme';

// Every theme must define the same keys. Keys are camelCase; they become kebab-case CSS vars
// (e.g. textMuted -> --co-text-muted).
export const THEMES = {
  dark: {
    background: '#07090f', // App background (deep blue-black).
    backgroundGlow: 'rgba(94, 231, 255, 0.08)', // Soft radial glow behind content.
    surface: 'rgba(255, 255, 255, 0.04)', // Frosted panel fill.
    surfaceBorder: 'rgba(255, 255, 255, 0.08)', // Thin panel outline.
    text: '#e6e9f2', // Primary text.
    textMuted: '#8a93a8', // Secondary text.
    accent: '#5ee7ff', // Primary accent (cyan).
    accentAlt: '#8b5cff', // Second gradient stop (violet).
  },
  light: {
    background: '#f5f7fb',
    backgroundGlow: 'rgba(139, 92, 255, 0.08)',
    surface: 'rgba(255, 255, 255, 0.7)',
    surfaceBorder: 'rgba(15, 23, 42, 0.08)',
    text: '#0f172a',
    textMuted: '#5b6478',
    accent: '#0ea5c6',
    accentAlt: '#7c3aed',
  },
} as const satisfies Record<ThemeName, Record<string, string>>;

// System font stacks: no web-font download, so the app works fully offline.
export const FONTS = {
  sans: "'Segoe UI Variable', 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif",
  mono: "'Cascadia Code', Consolas, ui-monospace, monospace",
} as const;
