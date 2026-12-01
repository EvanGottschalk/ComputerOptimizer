import { mkdtemp, readdir, readFile, rm, writeFile, appendFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { APP_DATA_FOLDER_NAME, DATA_DIR_ENV, DATA_FILES } from '@config/app_config';
import { SETTINGS_DEFAULTS } from '@config/settings_defaults';
import { appDataDir } from '@/server/appData';
import { createActivityLog, type NewActivity } from '@/server/log/activityLog';
import { createSettingsStore, mergeOverDefaults, renameWithRetry } from '@/server/settings/store';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'co-data-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('appDataDir', () => {
  it('defaults to %APPDATA%\\ComputerOptimizer', () => {
    expect(appDataDir({ APPDATA: 'C:\\Users\\Ann\\AppData\\Roaming' })).toBe(
      path.join('C:\\Users\\Ann\\AppData\\Roaming', APP_DATA_FOLDER_NAME),
    );
  });
  it('honours the override', () => {
    expect(appDataDir({ [DATA_DIR_ENV]: dir, APPDATA: 'X:\\nope' })).toBe(path.resolve(dir));
  });
  it('falls back to the home folder', () => {
    expect(appDataDir({})).toBe(
      path.join(os.homedir(), 'AppData', 'Roaming', APP_DATA_FOLDER_NAME),
    );
  });
});

describe('activity log', () => {
  it('appends entries and lists them newest first, with paging', async () => {
    let t = Date.parse('2026-11-30T10:00:00Z');
    const log = createActivityLog(path.join(dir, 'nested'), () => new Date((t += 1000)));
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) {
      ids.push(
        (await log.append({ action: 'recycle', target: String(i), outcome: 'done', bytes: i })).id,
      );
    }
    const first = await log.list({ limit: 2 });
    expect(first.entries.map((e) => e.target)).toEqual(['4', '3']);
    expect(first.nextBefore).toBe(ids[3]);
    const second = await log.list({ limit: 2, before: first.nextBefore! });
    expect(second.entries.map((e) => e.target)).toEqual(['2', '1']);
    const last = await log.list({ limit: 2, before: second.nextBefore! });
    expect(last.entries.map((e) => e.target)).toEqual(['0']);
    expect(last.nextBefore).toBeNull();
    expect(first.entries[0]!.ts).toBe('2026-11-30T10:00:05.000Z');
  });

  it('keeps concurrent appends on separate, complete lines', async () => {
    const log = createActivityLog(dir);
    await Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        log.append({ action: 'recycle', target: String(i), outcome: 'done' }),
      ),
    );
    const lines = (await readFile(path.join(dir, DATA_FILES.activity), 'utf8')).trim().split('\n');
    expect(lines).toHaveLength(25);
    expect((await log.list({ limit: 100 })).entries).toHaveLength(25);
  });

  it('skips damaged lines and returns nothing for an unknown cursor or missing file', async () => {
    const log = createActivityLog(dir);
    expect((await log.list()).entries).toEqual([]);
    await log.append({ action: 'recycle', target: '1', outcome: 'done' });
    await appendFile(path.join(dir, DATA_FILES.activity), '{"half": \nnot json\n{"id":"x"}\n\n');
    await log.append({ action: 'settings-reset', target: 'all', outcome: 'done' });
    expect((await log.list()).entries.map((e) => e.action)).toEqual(['settings-reset', 'recycle']);
    expect(await log.list({ before: 'no-such-id' })).toEqual({ entries: [], nextBefore: null });
  });

  it('rejects malformed entries before writing', async () => {
    const log = createActivityLog(dir);
    const bad = { action: 'format-disk', target: 'C:', outcome: 'done' } as unknown as NewActivity;
    await expect(log.append(bad)).rejects.toThrow();
    expect((await log.list()).entries).toEqual([]);
  });
});

describe('settings store', () => {
  it('returns defaults when nothing is saved', async () => {
    expect(await createSettingsStore(dir).load()).toEqual(SETTINGS_DEFAULTS);
  });

  it('saves a partial update and keeps the rest', async () => {
    const store = createSettingsStore(dir);
    await store.update({ general: { theme: 'light' } });
    const saved = await store.update({ scanning: { largeFileThresholdMb: 250 } });
    expect(saved.general.theme).toBe('light');
    expect(saved.scanning.largeFileThresholdMb).toBe(250);
    expect(saved.general.autoOpenBrowser).toBe(true);
    expect(await createSettingsStore(dir).load()).toEqual(saved);
    expect(await readdir(dir)).toEqual([DATA_FILES.settings]); // No temp file left behind.
  });

  it('rejects invalid updates and unknown keys without saving', async () => {
    const store = createSettingsStore(dir);
    await expect(store.update({ general: { theme: 'neon' } })).rejects.toThrow();
    await expect(store.update({ scanning: { largeFileThresholdMb: 1 } })).rejects.toThrow();
    await expect(store.update({ general: { surprise: true } })).rejects.toThrow();
    await expect(store.update({ extra: {} })).rejects.toThrow();
    await expect(store.update('nope')).rejects.toThrow();
    expect(await readdir(dir)).toEqual([]);
  });

  it('serializes concurrent updates', async () => {
    const store = createSettingsStore(dir);
    await Promise.all([
      store.update({ general: { theme: 'light' } }),
      store.update({ scanning: { oldDownloadDays: 30 } }),
      store.update({ safety: { protectedFolders: ['D:\\Keep'] } }),
    ]);
    const s = await store.load();
    expect([s.general.theme, s.scanning.oldDownloadDays, s.safety.protectedFolders]).toEqual([
      'light',
      30,
      ['D:\\Keep'],
    ]);
  });

  it('keeps valid stored fields and replaces invalid ones with defaults', () => {
    const merged = mergeOverDefaults({
      general: { theme: 'light', sizeUnits: 'furlongs' },
      scanning: 'oops',
      safety: { protectedFolders: ['D:\\Keep'], unknown: 1 },
      extra: true,
    });
    expect(merged.general.theme).toBe('light');
    expect(merged.general.sizeUnits).toBe(SETTINGS_DEFAULTS.general.sizeUnits);
    expect(merged.scanning).toEqual(SETTINGS_DEFAULTS.scanning);
    expect(merged.safety.protectedFolders).toEqual(['D:\\Keep']);
    expect(mergeOverDefaults(null)).toEqual(SETTINGS_DEFAULTS);
    expect(mergeOverDefaults([1])).toEqual(SETTINGS_DEFAULTS);
  });

  it('sets aside a file that is not JSON and starts from defaults', async () => {
    await writeFile(path.join(dir, DATA_FILES.settings), '{ broken');
    const store = createSettingsStore(dir, () => new Date('2026-11-30T12:00:00Z'));
    expect(await store.load()).toEqual(SETTINGS_DEFAULTS);
    expect((await readdir(dir)).sort()).toEqual([
      `${DATA_FILES.settings}.bad-2026-11-30T12-00-00-000Z`,
    ]);
  });

  it('retries a rename that Windows briefly blocks, but not other errors', async () => {
    const busy = Object.assign(new Error('busy'), { code: 'EPERM' });
    let calls = 0;
    await renameWithRetry('a', 'b', 3, async () => {
      if (++calls < 3) throw busy;
    });
    expect(calls).toBe(3);

    calls = 0;
    await expect(
      renameWithRetry('a', 'b', 2, async () => {
        calls++;
        throw busy;
      }),
    ).rejects.toThrow('busy');
    expect(calls).toBe(2);

    const missing = Object.assign(new Error('gone'), { code: 'ENOENT' });
    await expect(
      renameWithRetry('a', 'b', 5, async () => {
        throw missing;
      }),
    ).rejects.toThrow('gone');
  });

  it('resets to defaults', async () => {
    const store = createSettingsStore(dir);
    await store.update({ general: { theme: 'light' } });
    expect(await store.reset()).toEqual(SETTINGS_DEFAULTS);
    expect(await store.load()).toEqual(SETTINGS_DEFAULTS);
  });

  it('never hands out the shared defaults object', async () => {
    const a = await createSettingsStore(dir).load();
    a.scanning.roots.push('X:\\');
    expect(SETTINGS_DEFAULTS.scanning.roots).toEqual([]);
  });
});
