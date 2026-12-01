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
import { createScanManager, type ScanManager } from './scan/scanManager';
import { createCpuTracker } from './speedup/processes';
import os from 'node:os';

interface Services {
  platform: PlatformAdapter;
  settings: SettingsStore;
  activity: ActivityLog;
  scans: ScanManager;
  /** Turns successive process lists into CPU percentages. */
  processCpu: ReturnType<typeof createCpuTracker>;
}

const MIB = 1024 * 1024;

const KEY = Symbol.for('computer-optimizer.services');
type Holder = { [KEY]?: Services };

export function services(): Services {
  const holder = globalThis as Holder;
  if (!holder[KEY]) {
    const dir = appDataDir();
    const platform = createWindowsPlatform();
    const settings = createSettingsStore(dir);
    const activity = createActivityLog(dir);
    holder[KEY] = {
      platform,
      settings,
      activity,
      processCpu: createCpuTracker(os.cpus().length),
      scans: createScanManager({
        log: () => activity,
        context: async (roots) => {
          const [known, current, guard] = await Promise.all([
            platform.knownFolders(),
            settings.load(),
            guardContextFor(roots),
          ]);
          return {
            locations: {
              temp: known.temp,
              localAppData: known.localAppData,
              roamingAppData: known.roamingAppData,
              downloads: known.downloads,
              desktop: known.desktop,
            },
            settings: {
              largeFileThresholdBytes: current.scanning.largeFileThresholdMb * MIB,
              oldDownloadDays: current.scanning.oldDownloadDays,
            },
            guard,
            excluded: current.scanning.excludedFolders,
          };
        },
      }),
    };
  }
  return holder[KEY];
}

/** What a scan covers when none is chosen: Settings › Scanning roots, else the profile. */
export async function defaultScanRoots(): Promise<string[]> {
  const { settings, platform } = services();
  const configured = (await settings.load()).scanning.roots;
  return configured.length > 0 ? configured : [(await platform.knownFolders()).profile];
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
