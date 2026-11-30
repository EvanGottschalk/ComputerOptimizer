// Every user-facing string in the app (and the launcher's console output).
// Grouped by area. Components import from here; nothing is hardcoded in components.
import { APP_NAME } from './app_config';

// Temporary landing screen shown until the Phase 1 app shell replaces it.
export const PLACEHOLDER_TEXT = {
  title: APP_NAME,
  subtitle: 'Safely clean up and speed up your computer.',
  status: 'Phase 0 complete: project scaffolding is ready.',
} as const;

// Console messages printed by scripts/launch.ts.
export const LAUNCHER_TEXT = {
  building: 'Building the app (first run or code changed)…',
  buildFailed: 'Build failed. See the output above.',
  starting: (url: string) => `Starting ${APP_NAME} at ${url} …`,
  ready: (url: string) => `${APP_NAME} is running at ${url}  (press Ctrl+C to stop)`,
  portInUse: (port: number) =>
    `Port ${port} is already in use. Close the other program using it, or change APP_PORT in config/app_config.ts.`,
  timeout: 'The server did not start in time.',
  openFailed: (url: string) => `Could not open the browser automatically. Open ${url} manually.`,
} as const;
