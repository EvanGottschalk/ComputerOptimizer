import { describe, expect, it, vi } from 'vitest';
import { powershellPath, scriptPath, SCRIPTS } from '@/server/platform/runPowerShell';
import { cached, isApprovedEnabled, startupItemId } from '@/server/platform/windows';
import { existsSync } from 'node:fs';

describe('StartupApproved flag', () => {
  it.each<[number | null, boolean]>([
    [null, true],
    [2, true],
    [6, true],
    [3, false],
    [7, false],
  ])('%s → enabled=%s', (byte, enabled) => {
    expect(isApprovedEnabled(byte)).toBe(enabled);
  });
});

describe('startupItemId', () => {
  it('is stable, case-insensitive, and distinguishes locations', () => {
    const a = startupItemId('user', 'HKCU\\Run', 'OneDrive');
    expect(a).toBe(startupItemId('user', 'hkcu\\run', 'onedrive'));
    expect(a).not.toBe(startupItemId('machine', 'HKCU\\Run', 'OneDrive'));
    expect(a).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe('cached', () => {
  it('reuses a result within the window and reloads after it', async () => {
    let t = 0;
    const load = vi.fn(async () => t);
    const get = cached(100, load, () => t);
    expect(await get()).toBe(0);
    t = 50;
    expect(await get()).toBe(0);
    t = 150;
    expect(await get()).toBe(150);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('does not cache failures', async () => {
    let fail = true;
    const get = cached(1_000, async () => {
      if (fail) throw new Error('nope');
      return 'ok';
    });
    await expect(get()).rejects.toThrow('nope');
    fail = false;
    expect(await get()).toBe('ok');
  });
});

describe('PowerShell runner', () => {
  it('calls powershell.exe by absolute path under SystemRoot', () => {
    expect(powershellPath({ SystemRoot: 'D:\\Win' })).toBe(
      'D:\\Win\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
    );
    expect(powershellPath({})).toBe(
      'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
    );
  });

  it('has a script file for every allowed script name', () => {
    for (const name of SCRIPTS) expect(existsSync(scriptPath(name)), name).toBe(true);
  });
});
