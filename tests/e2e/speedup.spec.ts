// Speed up, end to end. READ-ONLY: these tests never toggle startup apps, switch power plans
// or end processes on this computer (changes are covered by unit tests with a fake Windows).
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 950 });
});

test('the overview shows live readings, quick wins and power plans', async ({ page }) => {
  await page.goto('/speed-up');
  for (const label of ['Processor', 'Memory', 'Free on system drive', 'Running for']) {
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(page.getByText(/^\d+%$/).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Worth doing' })).toBeVisible();
  await expect(page.getByText('Active', { exact: true })).toBeVisible();
});

test('startup apps list with switches; machine-wide apps cannot be switched', async ({ page }) => {
  await page.goto('/speed-up?tab=startup');
  const grid = page.getByRole('grid', { name: 'Startup apps' });
  await expect(grid).toBeVisible();
  await expect(page.getByText(/^\d+ of \d+ start with Windows$/)).toBeVisible();
  const switches = grid.getByRole('switch');
  const count = await switches.count();
  for (let i = 0; i < count; i++) {
    const row = grid.getByRole('row').filter({ has: switches.nth(i) });
    const locked = (await row.getByLabel(/needs administrator rights/).count()) > 0;
    if (locked) await expect(switches.nth(i)).toBeDisabled();
  }
});

test('processes list offers End task only for ordinary apps, and asks first', async ({ page }) => {
  await page.goto('/speed-up?tab=processes');
  const grid = page.getByRole('grid', { name: 'Running apps' });
  await expect(grid.getByRole('row').nth(1)).toBeVisible();
  // Windows' own processes never get the button.
  for (const name of ['System', 'svchost', 'dwm', 'csrss']) {
    const rows = grid.getByRole('row').filter({ hasText: new RegExp(`^${name}\\b`) });
    if ((await rows.count()) > 0) {
      await expect(rows.first().getByRole('button', { name: /^End / })).toHaveCount(0);
    }
  }
  const end = grid.getByRole('button', { name: /^End / }).first();
  if ((await end.count()) > 0) {
    await end.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('cannot be undone');
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Cancel' }).click(); // Never actually end anything.
    await expect(dialog).toBeHidden();
  }
});
