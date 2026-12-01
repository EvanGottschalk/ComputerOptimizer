// Clean up, end to end, against the fake "messy computer" fixture. These tests stop at the
// confirm dialog: moving files is covered by unit tests, so the real Recycle Bin is untouched.
import { realpath } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { API_ROUTES, SESSION_TOKEN_HEADER, SESSION_TOKEN_META } from '../../config/app_config';
import { makeMessyTree, type MessyTree } from '../fixtures/makeMessyTree';

test.describe.configure({ mode: 'serial' });

let tree: MessyTree;
let profile: string;

test.beforeAll(async () => {
  // In the home folder, not Temp: Temp is inside AppData, where the app treats every
  // non-cache file as app-owned (Protected), so nothing could be selected.
  tree = await makeMessyTree({ largeBytes: 12 * 1024 * 1024, parentDir: os.homedir() });
  profile = path.join(await realpath(tree.root), 'Users', 'TestUser');
});

test.afterAll(async () => {
  await tree?.cleanup();
});

/** Starts a scan of the fixture through the API (the page offers only real folders). */
async function scanFixture(page: Page) {
  await page.goto('/clean-up');
  const token = await page.locator(`meta[name="${SESSION_TOKEN_META}"]`).getAttribute('content');
  const status = await page.evaluate(
    async ({ url, header, token, roots }) => {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', [header]: token },
        body: JSON.stringify({ roots }),
      });
      return res.status;
    },
    { url: API_ROUTES.scan, header: SESSION_TOKEN_HEADER, token: token!, roots: [profile] },
  );
  expect(status).toBe(200);
  await page.reload();
}

test('the Scan button starts a scan and the live updates carry it to the overview', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  // Point the button's scan at the small fixture instead of the real user folder (a real
  // scan would take minutes and slow every other test). Cancelling is unit-tested.
  await page.route(`**${API_ROUTES.scan}`, (route) =>
    route.request().method() === 'POST'
      ? route.continue({ postData: JSON.stringify({ roots: [profile] }) })
      : route.continue(),
  );
  await page.goto('/clean-up');
  await page
    .getByRole('button', { name: /^Scan( again)?$/ })
    .first()
    .click();
  // Generous: in a full parallel run, dev mode compiles routes on first use.
  await expect(page.getByText(/^Scanned .+ files, .+ in total$/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('heading', { name: 'What can be cleaned' })).toBeVisible();
});

test('a finished scan shows the overview with categories', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await scanFixture(page);
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText(
    /can be freed safely|Nothing needs clearing/,
  );
  for (const title of ['Temporary files', 'Browser caches', 'Large files', 'Recycle Bin']) {
    await expect(page.getByRole('heading', { name: title, level: 3 })).toBeVisible();
  }
});

test('Explore drills into folders and back', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/clean-up?tab=explore');
  const crumbs = page.getByRole('navigation', { name: 'Scanned folders' });
  await expect(crumbs).toContainText(profile);
  await page
    .getByRole('list', { name: 'Contents by size' })
    .getByRole('button', { name: 'Open AppData' })
    .click();
  // (Count crumbs: the fixture itself lives under AppData\Local\Temp, so text won't do.)
  await expect(crumbs.getByRole('listitem')).toHaveCount(2);
  await expect(crumbs.getByRole('listitem').last()).toHaveText(/AppData$/);
  await crumbs.getByRole('button', { name: profile }).click();
  await expect(crumbs.getByRole('listitem')).toHaveCount(1);
});

test('Large files lists, filters, and opens the review with a confirm step', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/clean-up?tab=large-files');
  const grid = page.getByRole('grid', { name: 'Largest files' });
  await expect(grid.getByRole('row')).toHaveCount(4); // Header + 3 files.

  await page.getByLabel('Type').selectOption('video');
  await expect(grid.getByRole('row')).toHaveCount(2);
  await page.getByLabel('Type').selectOption('');

  await grid
    .getByRole('row')
    .filter({ hasText: 'screen-recording.mp4' })
    .getByRole('checkbox')
    .check();
  await page.getByRole('button', { name: 'Review selected' }).click();

  const drawer = page.getByRole('dialog', { name: 'Review selected files' });
  await expect(drawer).toContainText('screen-recording.mp4');
  await drawer.getByRole('button', { name: 'Move to Recycle Bin' }).click();

  const confirm = page.getByRole('dialog', { name: 'Move 1 item to the Recycle Bin?' });
  await expect(confirm).toContainText('1 of your own files');
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirm).toBeHidden();
});

test('"Show the largest files here" filters Large files to that folder', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/clean-up?tab=explore');
  await page
    .getByRole('list', { name: 'Contents by size' })
    .getByRole('button', { name: 'Open Videos' })
    .click();
  // Wait until Explore is inside Videos, so the link points there.
  await expect(
    page.getByRole('navigation', { name: 'Scanned folders' }).getByRole('listitem').last(),
  ).toHaveText(/Videos$/);
  await page.getByRole('link', { name: 'Show the largest files here' }).click();
  const grid = page.getByRole('grid', { name: 'Largest files' });
  await expect(grid.getByRole('row')).toHaveCount(2);
  await expect(page.getByText('In folder')).toBeVisible();
});
