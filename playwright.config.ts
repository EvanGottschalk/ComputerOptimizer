import { defineConfig, devices } from '@playwright/test';
import { APP_URL, LAUNCHER } from './config/app_config';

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
  },
});
