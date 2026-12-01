import { PATH_GUARD } from '@config/cleanup_config';
import { APP_NAME, APP_VERSION } from '@config/app_config';
import type { AboutView } from '@/lib/settingsTypes';
import { appDataDir, appInstallDir } from '@/server/appData';
import { handle, json } from '@/server/http';
import { systemLocationsFromEnv } from '@/server/safety/systemLocations';

/** Version, where things are stored, and the built-in protected list (read-only). */
export function GET() {
  return handle(async () => {
    const system = systemLocationsFromEnv(process.env, [appInstallDir(), appDataDir()]);
    const view: AboutView = {
      name: APP_NAME,
      version: APP_VERSION,
      dataDir: appDataDir(),
      installDir: appInstallDir(),
      protectedList: {
        locations: [...system.protectedRoots, ...system.profileProtected, ...system.appLocations],
        names: [
          ...PATH_GUARD.protectedNames,
          ...PATH_GUARD.protectedNamePrefixes.map((p) => `${p}*`),
        ],
        extensions: [...PATH_GUARD.protectedExtensions],
      },
    };
    return json(view);
  });
}
