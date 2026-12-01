/**
 * One instance of each server service per process, shared by every route handler.
 * Kept on globalThis so dev-mode hot reloads don't create duplicates (which would break the
 * "one write at a time" queues in the settings store and activity log).
 */
import { createActivityLog, type ActivityLog } from './log/activityLog';
import { appDataDir, appInstallDir } from './appData';
import type { GuardContext } from './safety/pathGuard';
import { systemLocationsFromEnv } from './safety/systemLocations';
import { createSettingsStore, type SettingsStore } from './settings/store';
import type { PlatformAdapter } from './platform/types';
import { createWindowsPlatform } from './platform/windows';

interface Services {
  platform: PlatformAdapter;
  settings: SettingsStore;
  activity: ActivityLog;
}

const KEY = Symbol.for('computer-optimizer.services');
type Holder = { [KEY]?: Services };

export function services(): Services {
  const holder = globalThis as Holder;
  if (!holder[KEY]) {
    const dir = appDataDir();
    holder[KEY] = {
      platform: createWindowsPlatform(),
      settings: createSettingsStore(dir),
      activity: createActivityLog(dir),
    };
  }
  return holder[KEY];
}

/**
 * The guard context for a cleanup run (Phase 3): only inside `allowedRoots`, never in
 * system locations, this app's own folders, or folders the user protected.
 */
export async function guardContextFor(allowedRoots: string[]): Promise<GuardContext> {
  const settings = await services().settings.load();
  return {
    system: systemLocationsFromEnv(process.env, [appInstallDir(), appDataDir()]),
    allowedRoots,
    userProtected: settings.safety.protectedFolders,
  };
}
