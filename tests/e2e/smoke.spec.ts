import { expect, test } from '@playwright/test';
import { SITE_TITLE } from '../../config/site_metadata';
import { PLACEHOLDER_TEXT } from '../../config/ui_text';

test('app loads with the dark theme', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(SITE_TITLE);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(PLACEHOLDER_TEXT.title);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
