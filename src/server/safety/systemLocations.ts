import path from 'node:path';
import { PATH_GUARD } from '@config/cleanup_config';
import type { SystemLocations } from './pathGuard';

const win = path.win32;

type Env = Record<string, string | undefined>;

/** Case-insensitive environment lookup (Windows variable names ignore case). */
function envValue(env: Env, name: string): string | undefined {
  const key = Object.keys(env).find((k) => k.toLowerCase() === name.toLowerCase());
  const value = key === undefined ? undefined : env[key];
  return value && value.trim() !== '' ? value : undefined;
}

/**
 * Builds the protected locations for the guard from the Windows environment.
 * `appLocations` = this app's install folder and data folder.
 */
export function systemLocationsFromEnv(env: Env, appLocations: string[]): SystemLocations {
  const systemDrive = (envValue(env, 'SystemDrive') ?? 'C:').replace(/[\\/]+$/, '') + '\\';

  const fromEnv = PATH_GUARD.protectedEnvVars
    .map((name) => envValue(env, name))
    .filter((v): v is string => v !== undefined);
  const driveFolders = PATH_GUARD.protectedDriveFolders.map((f) => win.join(systemDrive, f));

  const userProfile = envValue(env, 'USERPROFILE') ?? '';
  const usersRoot = userProfile ? win.dirname(userProfile) : win.join(systemDrive, 'Users');

  // De-duplicate ignoring case (C:\WINDOWS from the environment = C:\Windows from the list).
  const seen = new Set<string>();
  const protectedRoots = [...fromEnv, ...driveFolders].filter((p) => {
    const key = win.resolve(p).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return {
    protectedRoots,
    userProfile,
    usersRoot,
    profileProtected: userProfile
      ? PATH_GUARD.protectedProfilePaths.map((rel) => win.join(userProfile, ...rel.split('/')))
      : [],
    appLocations,
  };
}
