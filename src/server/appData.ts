import os from 'node:os';
import path from 'node:path';
import { APP_DATA_FOLDER_NAME, DATA_DIR_ENV } from '@config/app_config';

/**
 * Where settings.json and activity.jsonl live: %APPDATA%\ComputerOptimizer, unless
 * CO_DATA_DIR overrides it (tests use that so they never touch the real folder).
 */
export function appDataDir(env: Record<string, string | undefined> = process.env): string {
  const override = env[DATA_DIR_ENV];
  if (override && override.trim() !== '') return path.resolve(override);
  const roaming = env.APPDATA ?? path.join(os.homedir(), 'AppData', 'Roaming');
  return path.join(roaming, APP_DATA_FOLDER_NAME);
}

/** The folder the app runs from (the repo). Protected from cleanup. */
export function appInstallDir(): string {
  return process.cwd();
}
