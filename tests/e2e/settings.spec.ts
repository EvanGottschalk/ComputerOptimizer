// Settings, end to end. Runs AFTER the other e2e tests (its own Playwright project), one test
// at a time, because it changes saved settings that every page reads. It ends with
// "Reset settings", leaving the (temporary e2e) settings at their defaults.
import { expect, test } from '@playwright/test';
import { SECTIONS, THEME_ATTRIBUTE } from '../../config/ui_config';
import { SETTINGS_TEXT } from '../../config/ui_text';

test.describe.configure({ mode: 'serial' });

const t = SETTINGS_TEXT;
const tab = (name: string) => `${SECTIONS.settings.href}?tab=${name}`;

test('the theme is saved and rendered by the server on the next load', async ({ page }) => {
  await page.goto(tab('general'));
  const theme = page.getByRole('radiogroup', { name: t.general.theme.label });
  await theme.getByRole('radio', { name: t.general.theme.options.light }).click();
  await expect(page.locator('html')).toHaveAttribute(THEME_ATTRIBUTE, 'light');
  await page.goto(SECTIONS.cleanUp.href);
  await expect(page.locator('html')).toHaveAttribute(THEME_ATTRIBUTE, 'light');

  await page.goto(tab('general'));
  await theme.getByRole('radio', { name: t.general.theme.options.dark }).click();
  await expect(page.locator('html')).toHaveAttribute(THEME_ATTRIBUTE, 'dark');
});

test('size units change every size on screen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(tab('general'));
  const gauge = page.getByRole('link', { name: /^Drive [A-Z]: is \d+% full$/ });
  await expect(gauge).toBeVisible();
  // e.g. "930 GB" (1,024-based) vs "999 GB" (1,000-based) for the drive's total.
  const total = async () => /of ([\d.,]+ [KMGT]B) used/.exec(await gauge.innerText())?.[1];
  const binaryTotal = await total();
  expect(binaryTotal).toBeTruthy();
  const units = page.getByRole('radiogroup', { name: t.general.sizeUnits.label });
  await units.getByRole('radio', { name: t.general.sizeUnits.options.decimal }).click();
  await expect.poll(total).not.toBe(binaryTotal);
  await units.getByRole('radio', { name: t.general.sizeUnits.options.binary }).click();
  await expect.poll(total).toBe(binaryTotal);
});

test('folder lists check what is typed', async ({ page }) => {
  await page.goto(tab('scanning'));
  const skipInput = page.getByLabel(t.folders.addLabel(t.scanning.excluded.label));
  await skipInput.fill('Videos');
  await skipInput.press('Enter');
  await expect(page.getByText(/is not a full folder path/)).toBeVisible();

  const folder = 'C:\\co-e2e-skip-me';
  await skipInput.fill(folder);
  await skipInput.press('Enter');
  await expect(page.getByText(folder, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: t.folders.remove(folder) }).click();
  await expect(page.getByText(folder, { exact: true })).toHaveCount(0);

  const rootInput = page.getByLabel(t.folders.addLabel(t.scanning.roots.label));
  await rootInput.fill('C:\\co-e2e-does-not-exist');
  await rootInput.press('Enter');
  await expect(page.getByText(/does not exist or is not a folder/)).toBeVisible();
});

test('numbers save when you leave the field, and out-of-range values are refused', async ({
  page,
}) => {
  await page.goto(tab('scanning'));
  const field = page.getByRole('spinbutton', { name: t.scanning.oldDownload.label });
  await field.fill('45');
  await field.press('Enter');
  await expect(page.getByText(t.saved).first()).toBeVisible();
  await page.reload();
  await expect(field).toHaveValue('45');

  await field.fill('1');
  await field.press('Enter');
  await expect(page.getByText('The request was not valid.')).toBeVisible();
  await expect(field).toHaveValue('45');
});

test('safety shows the built-in protected list', async ({ page }) => {
  await page.goto(tab('safety'));
  await expect(page.getByText('login data', { exact: true })).toBeVisible();
  await expect(page.getByText('.kdbx', { exact: true })).toBeVisible();
  const strict = page.getByRole('radiogroup', { name: t.safety.strictness.label });
  await expect(strict.getByRole('radio', { checked: true })).toHaveText(
    t.safety.strictness.options.standard,
  );
});

test('reset puts everything back and is recorded in Activity', async ({ page }) => {
  await page.goto(tab('about'));
  await expect(page.getByText(t.about.dataDir)).toBeVisible();
  await page.getByRole('button', { name: t.about.reset }).click();
  const dialog = page.getByRole('dialog', { name: t.about.resetConfirmTitle });
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await dialog.getByRole('button', { name: t.about.reset }).click();
  await expect(page.getByText(t.about.resetDone)).toBeVisible();

  await page.goto(tab('scanning'));
  await expect(page.getByRole('spinbutton', { name: t.scanning.oldDownload.label })).toHaveValue(
    '90',
  );

  await page.goto(tab('activity'));
  await expect(page.getByText(t.activity.actions['settings-reset']()).first()).toBeVisible();
});
