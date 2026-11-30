import { describe, expect, it } from 'vitest';
import { APP_HOST, APP_PORT, APP_URL, APP_VERSION, ALLOWED_HOSTNAMES } from '@config/app_config';
import { DEFAULT_THEME, THEMES } from '@config/ui_config';
import { themeVars } from '@/lib/themeVars';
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

  it('turns theme tokens into prefixed kebab-case CSS variables', () => {
    const vars = themeVars('dark');
    expect(vars['--co-text-muted']).toBe(THEMES.dark.textMuted);
    expect(vars['--co-font-sans']).toBeTruthy();
  });
});
