import { mkdtemp, realpath, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { THEME_ATTRIBUTE } from '@config/ui_config';
import { defaultSettings } from '@/lib/settingsSchema';
import { serverTheme, themeInitScript } from '@/lib/themeScript';
import { checkFolders, tidyFolders } from '@/server/settings/folders';
import type { Scan } from '@/server/scan/scanManager';
import { isStale } from '@/server/scan/views';

describe('folder lists in settings', () => {
  let dir: string;
  beforeAll(async () => {
    dir = await realpath(await mkdtemp(path.join(os.tmpdir(), 'co-folders-')));
  });
  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('tidies and de-duplicates paths', () => {
    expect(tidyFolders(['C:/Users/Ann/Videos/', 'c:\\users\\ann\\videos', ' D:\\Keep '])).toEqual({
      ok: ['C:\\Users\\Ann\\Videos', 'D:\\Keep'],
    });
    expect(tidyFolders(['Videos'])).toEqual({ bad: 'Videos' });
    expect(tidyFolders(['\\\\nas\\share'])).toEqual({ bad: '\\\\nas\\share' });
  });

  it('requires scan locations to exist, but not skipped or protected folders', async () => {
    const missing = path.join(dir, 'nope');
    expect(await checkFolders({ scanning: { roots: [dir] } })).toEqual({
      patch: { scanning: { roots: [dir] } },
    });
    expect(await checkFolders({ scanning: { roots: [missing] } })).toEqual({
      problem: { field: 'roots', folder: missing, reason: 'not-found' },
    });
    expect(await checkFolders({ scanning: { excludedFolders: [missing] } })).toEqual({
      patch: { scanning: { excludedFolders: [missing] } },
    });
    expect(await checkFolders({ safety: { protectedFolders: ['relative'] } })).toEqual({
      problem: { field: 'protectedFolders', folder: 'relative', reason: 'not-a-path' },
    });
    expect(await checkFolders({ general: { theme: 'light' } })).toEqual({
      patch: { general: { theme: 'light' } },
    });
  });
});

describe('out-of-date scans', () => {
  const MIB = 1024 * 1024;
  const scanWith = (over: Partial<Scan['context']> = {}) =>
    ({
      context: {
        settings: { largeFileThresholdBytes: 500 * MIB, oldDownloadDays: 90 },
        excluded: [],
        guard: { userProtected: [] },
        ...over,
      },
    }) as unknown as Scan;

  it('is current when the scan used today’s settings', () => {
    expect(isStale(scanWith(), defaultSettings())).toBe(false);
  });

  it('is stale when any scan setting or protected folder changed', () => {
    const s = defaultSettings();
    expect(
      isStale(scanWith(), { ...s, scanning: { ...s.scanning, largeFileThresholdMb: 100 } }),
    ).toBe(true);
    expect(isStale(scanWith(), { ...s, scanning: { ...s.scanning, oldDownloadDays: 30 } })).toBe(
      true,
    );
    expect(
      isStale(scanWith(), { ...s, scanning: { ...s.scanning, excludedFolders: ['D:\\X'] } }),
    ).toBe(true);
    expect(
      isStale(scanWith(), { ...s, safety: { ...s.safety, protectedFolders: ['D:\\X'] } }),
    ).toBe(true);
    // Same folders, different case and order: not stale.
    expect(
      isStale(scanWith({ excluded: ['D:\\A', 'D:\\b'] }), {
        ...s,
        scanning: { ...s.scanning, excludedFolders: ['d:\\B', 'd:\\a'] },
      }),
    ).toBe(false);
  });
});

describe('theme', () => {
  it('renders explicit choices on the server and resolves "system" in the browser', () => {
    expect(serverTheme('light')).toBe('light');
    expect(serverTheme('dark')).toBe('dark');
    expect(serverTheme('system')).toBe('dark');
    expect(themeInitScript('light')).toBe('');
    const script = themeInitScript('system');
    expect(script).toContain('prefers-color-scheme: light');
    expect(script).toContain(THEME_ATTRIBUTE);
  });
});
