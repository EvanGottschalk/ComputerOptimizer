// OPT-IN, end to end, with the REAL Recycle Bin: scan the fixture, pick one file in Large
// files, review, confirm, and check it really left the disk while protected files stayed.
// It moves ONE fixture file (screen-recording.mp4, 12 MB) into your Recycle Bin.
//   Run with:  CO_TEST_REAL_RECYCLE=1 npx playwright test tests/e2e/real-recycle.spec.ts
import { access, realpath } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { API_ROUTES, SESSION_TOKEN_HEADER, SESSION_TOKEN_META } from '../../config/app_config';
import { CLEANUP_TEXT } from '../../config/ui_text';
import { makeMessyTree, type MessyTree } from '../fixtures/makeMessyTree';

test.skip(process.env.CO_TEST_REAL_RECYCLE !== '1', 'Opt-in: uses the real Recycle Bin.');
test.describe.configure({ mode: 'serial' });

let tree: MessyTree;
let profile: string;
const exists = (p: string) =>
  access(p).then(
    () => true,
    () => false,
  );

test.beforeAll(async () => {
  tree = await makeMessyTree({ largeBytes: 12 * 1024 * 1024, parentDir: os.homedir() });
  profile = path.join(await realpath(tree.root), 'Users', 'TestUser');
});
test.afterAll(async () => {
  await tree?.cleanup();
});

test('scan → review → move to the Recycle Bin, and protected files stay', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  const target = path.join(profile, 'Videos', 'screen-recording.mp4');
  const protectedFile = path.join(
    profile,
    'AppData',
    'Local',
    'Google',
    'Chrome',
    'User Data',
    'Default',
    'Login Data',
  );
  expect(await exists(target)).toBe(true);

  // Scan the fixture (the page only offers real folders, so start it through the API).
  await page.goto('/clean-up');
  const token = await page.locator(`meta[name="${SESSION_TOKEN_META}"]`).getAttribute('content');
  await page.evaluate(
    async ({ url, header, token, roots }) => {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', [header]: token },
        body: JSON.stringify({ roots }),
      });
    },
    { url: API_ROUTES.scan, header: SESSION_TOKEN_HEADER, token: token!, roots: [profile] },
  );

  await page.goto('/clean-up?tab=large-files');
  const grid = page.getByRole('grid', { name: 'Largest files' });
  await grid
    .getByRole('row')
    .filter({ hasText: 'screen-recording.mp4' })
    .getByRole('checkbox')
    .check();
  await page.getByRole('button', { name: 'Review selected' }).click();
  const drawer = page.getByRole('dialog', { name: 'Review selected files' });
  await drawer.getByRole('button', { name: CLEANUP_TEXT.review.move }).click();
  const confirm = page.getByRole('dialog', { name: CLEANUP_TEXT.review.confirmTitle('1') });
  await confirm.getByRole('button', { name: CLEANUP_TEXT.review.move }).click();

  await expect(page.getByText(CLEANUP_TEXT.review.resultFreed('12 MB'))).toBeVisible({
    timeout: 30_000,
  });
  expect(await exists(target)).toBe(false); // In the Recycle Bin now.
  expect(await exists(protectedFile)).toBe(true); // Never touched.

  // The run is in the activity history.
  await page.goto('/settings?tab=activity');
  await expect(page.getByText('Moved 1 item to the Recycle Bin').first()).toBeVisible();
});
