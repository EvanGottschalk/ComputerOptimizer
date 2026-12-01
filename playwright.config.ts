import { defineConfig, devices } from '@playwright/test';
import os from 'node:os';
import path from 'node:path';
import { APP_URL, DATA_DIR_ENV, LAUNCHER } from './config/app_config';

const E2E_DATA_DIR = path.join(os.tmpdir(), 'co-e2e-data');

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: APP_URL, trace: 'on-first-retry' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Playwright starts the dev server for the run and stops it afterwards.
  webServer: {
    command: `npm run dev -- ${LAUNCHER.flags.noOpen}`,
    url: APP_URL,
    reuseExistingServer: false,
    timeout: LAUNCHER.readyTimeoutMs * 2,
    // Settings / activity written during e2e runs go to a temp folder, never %APPDATA%.
    env: { [DATA_DIR_ENV]: E2E_DATA_DIR },
  },
});
