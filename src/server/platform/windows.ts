import { createHash } from 'node:crypto';
import { z } from 'zod';
import { PLATFORM } from '@config/app_config';
import { runPowerShell, setActivePowerPlan } from './runPowerShell';
import {
  driveSchema,
  knownFoldersSchema,
  powerPlanSchema,
  processListSchema,
  rawStartupItemSchema,
  recycleBinInfoSchema,
  type PlatformAdapter,
  type StartupItem,
} from './types';

/**
 * Task Manager's StartupApproved flag: the first byte is even (02, 06) when the item is
 * enabled and odd (03, 07) when the user disabled it. No flag at all means enabled.
 */
export function isApprovedEnabled(approvedByte: number | null): boolean {
  return approvedByte === null || approvedByte % 2 === 0;
}

export function startupItemId(scope: string, location: string, name: string): string {
  return createHash('sha256')
    .update(`${scope}\n${location.toLowerCase()}\n${name.toLowerCase()}`)
    .digest('hex')
    .slice(0, 16);
}

/** Caches a loader's result for `ms`, sharing one in-flight call between callers. */
export function cached<T>(ms: number, load: () => Promise<T>, now: () => number = Date.now) {
  let value: { at: number; promise: Promise<T> } | null = null;
  return (): Promise<T> => {
    if (value && now() - value.at < ms) return value.promise;
    const promise = load();
    value = { at: now(), promise };
    promise.catch(() => {
      if (value?.promise === promise) value = null; // Don't cache failures.
    });
    return promise;
  };
}

export function createWindowsPlatform(): PlatformAdapter {
  return {
    listDrives: cached(PLATFORM.cacheMs.drives, () =>
      runPowerShell('drives', z.array(driveSchema)),
    ),
    knownFolders: cached(PLATFORM.cacheMs.knownFolders, () =>
      runPowerShell('known-folders', knownFoldersSchema),
    ),
    recycleBinInfo: cached(PLATFORM.cacheMs.recycleBin, () =>
      runPowerShell('recycle-bin', recycleBinInfoSchema),
    ),
    async listStartupItems(): Promise<StartupItem[]> {
      const raw = await runPowerShell('startup-items', z.array(rawStartupItemSchema));
      return raw.map(({ approvedByte, ...item }) => ({
        ...item,
        id: startupItemId(item.scope, item.location, item.name),
        enabled: isApprovedEnabled(approvedByte),
      }));
    },
    listPowerPlans: () => runPowerShell('power-plans', z.array(powerPlanSchema)),
    listProcesses: () => runPowerShell('processes', processListSchema),
    async setStartupApproved(key, name, base64) {
      const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64');
      await runPowerShell('set-startup-approved', z.object({ ok: z.literal(true) }), [
        '-KeyB64',
        b64(key),
        '-NameB64',
        b64(name),
        '-ValueB64',
        base64 ?? '',
      ]);
    },
    setPowerPlan: (guid) => setActivePowerPlan(guid),
  };
}
