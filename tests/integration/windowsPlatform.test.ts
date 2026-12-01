// Reads real information from this Windows computer. Read-only: nothing is changed.
import { execFile } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { approvedFlag } from '@/server/speedup/changes';
import { z } from 'zod';
import { PlatformError, runPowerShell } from '@/server/platform/runPowerShell';
import { createWindowsPlatform } from '@/server/platform/windows';

const TIMEOUT = 30_000;

/** Reads one StartupApproved\Run value as base64 ('' if absent), outside the app's scripts. */
function runPowerShellRead(name: string): Promise<string> {
  const nameB64 = Buffer.from(name, 'utf8').toString('base64');
  const script =
    "$n=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('" +
    nameB64 +
    "'));$v=(Get-Item 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run').GetValue($n);" +
    'if($v){[Convert]::ToBase64String($v)}';
  const encoded = Buffer.from(script, 'utf16le').toString('base64');
  return new Promise((resolve, reject) =>
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
      (e, out) => (e ? reject(e) : resolve(String(out).trim())),
    ),
  );
}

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

  it('lists processes in this session', { timeout: TIMEOUT }, async () => {
    const list = await platform.listProcesses();
    expect(list.session).toBeGreaterThan(0);
    const me = list.processes.find((p) => p.pid === process.pid);
    expect(me?.session).toBe(list.session);
  });

  it('reads startup items with their flag key and publisher', { timeout: TIMEOUT }, async () => {
    for (const item of await platform.listStartupItems()) {
      expect(['Run', 'Run32', 'StartupFolder']).toContain(item.approvedKey);
      expect(typeof item.publisher).toBe('string');
    }
  });

  it('rejects output that does not match the expected shape', { timeout: TIMEOUT }, async () => {
    await expect(runPowerShell('recycle-bin', z.array(z.string()))).rejects.toBeInstanceOf(
      PlatformError,
    );
  });

  /**
   * Opt-in: writes and removes a StartupApproved flag for a made-up name (no real app is
   * affected; the registry ends as it started). Run with CO_TEST_REAL_STARTUP=1.
   */
  it.runIf(process.env.CO_TEST_REAL_STARTUP === '1')(
    'writes and removes a current-user startup flag',
    { timeout: TIMEOUT * 2 },
    async () => {
      const name = '-ComputerOptimizer self-test "quoted"';
      const off = approvedFlag(false);
      try {
        await platform.setStartupApproved('Run', name, off);
        expect(await runPowerShellRead(name)).toBe(off);
      } finally {
        // Always leave the registry as it was, even if a check above failed.
        await platform.setStartupApproved('Run', name, null);
      }
      expect(await runPowerShellRead(name)).toBe('');
    },
  );

  it('refuses script names that are not on the fixed list', async () => {
    // @ts-expect-error: not a real script name on purpose
    await expect(runPowerShell('..\\..\\evil', z.unknown())).rejects.toBeInstanceOf(PlatformError);
  });
});
