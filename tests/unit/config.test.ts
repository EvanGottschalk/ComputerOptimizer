import { describe, expect, it } from 'vitest';
import { APP_HOST, APP_PORT, APP_URL, APP_VERSION, ALLOWED_HOSTNAMES } from '@config/app_config';
import { DEFAULT_THEME, SECTIONS, THEMES, TOKENS } from '@config/ui_config';
import { NAV_TEXT, SECTION_TEXT } from '@config/ui_text';
import { themeCss, themeVars, toCssVars } from '@/lib/themeVars';
import pkg from '../../package.json';

describe('app config', () => {
  it('binds to loopback only', () => {
    expect(APP_HOST).toBe('127.0.0.1');
    expect(ALLOWED_HOSTNAMES).toContain(APP_HOST);
    expect(APP_URL).toBe(`http://${APP_HOST}:${APP_PORT}`);
  });

  it('keeps APP_VERSION in sync with package.json', () => {
    expect(APP_VERSION).toBe(pkg.version);
  });
});

describe('ui config', () => {
  it('defaults to the dark theme', () => {
    expect(DEFAULT_THEME).toBe('dark');
  });

  it('defines the same tokens in every theme', () => {
    const [first, ...rest] = Object.values(THEMES).map((t) => Object.keys(t).sort());
    for (const keys of rest) expect(keys).toEqual(first);
  });

  it('has nav text, section text, and copy for every tab of every section', () => {
    for (const [id, section] of Object.entries(SECTIONS) as Array<
      [keyof typeof SECTIONS, (typeof SECTIONS)[keyof typeof SECTIONS]]
    >) {
      expect(NAV_TEXT.sections[id]).toBeTruthy();
      const tabs = SECTION_TEXT[id].tabs as Record<string, { label: string }>;
      for (const tab of section.tabs) expect(tabs[tab]?.label, `${id}.${tab}`).toBeTruthy();
    }
  });
});

describe('theme css', () => {
  it('turns tokens into prefixed kebab-case CSS variables', () => {
    expect(themeVars('dark')['--co-text-muted']).toBe(THEMES.dark.textMuted);
    expect(toCssVars(TOKENS)['--co-radius-panel']).toBe(TOKENS.radiusPanel);
  });

  it('emits a :root block plus one block per theme', () => {
    const css = themeCss();
    expect(css).toContain(':root{--co-font-sans:');
    for (const name of Object.keys(THEMES)) expect(css).toContain(`:root[data-theme="${name}"]{`);
    expect(css).toContain(`--co-accent:${THEMES.light.accent}`);
  });
});
