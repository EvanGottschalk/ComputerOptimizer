// Reads real information from this Windows computer. Read-only: nothing is changed.
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { PlatformError, runPowerShell } from '@/server/platform/runPowerShell';
import { createWindowsPlatform } from '@/server/platform/windows';

const TIMEOUT = 30_000;

describe.runIf(process.platform === 'win32')('Windows platform (read-only)', () => {
  const platform = createWindowsPlatform();

  it('lists fixed drives, including the system drive', { timeout: TIMEOUT }, async () => {
    const drives = await platform.listDrives();
    const system = drives.find((d) => d.isSystem);
    expect(system).toBeDefined();
    expect(system!.mount).toBe(process.env.SystemDrive);
    expect(system!.totalBytes).toBeGreaterThan(system!.freeBytes);
  });

  it('finds the user folders', { timeout: TIMEOUT }, async () => {
    const folders = await platform.knownFolders();
    expect(folders.profile.toLowerCase()).toBe(process.env.USERPROFILE!.toLowerCase());
    expect(folders.downloads.length).toBeGreaterThan(3);
    expect(folders.temp).not.toMatch(/\\$/);
  });

  it('reads the Recycle Bin size', { timeout: TIMEOUT }, async () => {
    const info = await platform.recycleBinInfo();
    expect(info.items).toBeGreaterThanOrEqual(0);
    expect(info.bytes).toBeGreaterThanOrEqual(0);
  });

  it('lists startup items with ids and enabled state', { timeout: TIMEOUT }, async () => {
    const items = await platform.listStartupItems();
    for (const item of items) {
      expect(item.id).toMatch(/^[0-9a-f]{16}$/);
      expect(typeof item.enabled).toBe('boolean');
    }
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
  });

  it('lists power plans with exactly one active', { timeout: TIMEOUT }, async () => {
    const plans = await platform.listPowerPlans();
    expect(plans.length).toBeGreaterThan(0);
    expect(plans.filter((p) => p.active)).toHaveLength(1);
  });

  it('rejects output that does not match the expected shape', { timeout: TIMEOUT }, async () => {
    await expect(runPowerShell('recycle-bin', z.array(z.string()))).rejects.toBeInstanceOf(
      PlatformError,
    );
  });

  it('refuses script names that are not on the fixed list', async () => {
    // @ts-expect-error: not a real script name on purpose
    await expect(runPowerShell('..\\..\\evil', z.unknown())).rejects.toBeInstanceOf(PlatformError);
  });
});
