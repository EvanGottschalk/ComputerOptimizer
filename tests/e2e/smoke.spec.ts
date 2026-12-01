import { expect, test } from '@playwright/test';
import { SITE_NAME } from '../../config/site_metadata';
import { PREVIEW_ROUTE, SECTIONS, THEME_ATTRIBUTE } from '../../config/ui_config';
import { NAV_TEXT, PREVIEW_TEXT, SECTION_TEXT, SETTINGS_TEXT } from '../../config/ui_text';

test('home redirects to Clean up in the dark theme', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(new RegExp(`${SECTIONS.cleanUp.href}$`));
  await expect(page).toHaveTitle(`${SECTION_TEXT.cleanUp.title} | ${SITE_NAME}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(SECTION_TEXT.cleanUp.title);
  await expect(page.locator('html')).toHaveAttribute(THEME_ATTRIBUTE, 'dark');
});

test('sidebar navigates between sections and marks the active one', async ({ page }) => {
  await page.goto(SECTIONS.cleanUp.href);
  const nav = page.getByRole('navigation', { name: NAV_TEXT.ariaLabel });

  await nav.getByRole('link', { name: NAV_TEXT.sections.speedUp }).click();
  await expect(page).toHaveURL(new RegExp(SECTIONS.speedUp.href));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(SECTION_TEXT.speedUp.title);
  await expect(nav.getByRole('link', { name: NAV_TEXT.sections.speedUp })).toHaveAttribute(
    'aria-current',
    'page',
  );

  await nav.getByRole('link', { name: NAV_TEXT.sections.settings }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(SECTION_TEXT.settings.title);
});

test('tabs are driven by the URL and fall back to the first tab', async ({ page }) => {
  await page.goto(`${SECTIONS.settings.href}?tab=activity`);
  await expect(
    page.getByRole('link', { name: SECTION_TEXT.settings.tabs.activity.label }),
  ).toHaveAttribute('aria-current', 'page');

  await page.goto(`${SECTIONS.settings.href}?tab=bogus`);
  await expect(
    page.getByRole('link', { name: SECTION_TEXT.settings.tabs.general.label }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(
    page.getByRole('heading', { name: SETTINGS_TEXT.general.theme.label }),
  ).toBeVisible();
});

test('design preview tries the other theme without saving it', async ({ page }) => {
  await page.goto(PREVIEW_ROUTE);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(PREVIEW_TEXT.title);
  await page.getByRole('radio', { name: PREVIEW_TEXT.themes.light }).click();
  await expect(page.locator('html')).toHaveAttribute(THEME_ATTRIBUTE, 'light');
  // The app's theme is saved in Settings only, so other pages stay on the saved one.
  await page.goto(SECTIONS.cleanUp.href);
  await expect(page.locator('html')).toHaveAttribute(THEME_ATTRIBUTE, 'dark');
});

test('narrow screens get a top bar with every section', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(SECTIONS.cleanUp.href);
  const nav = page.getByRole('navigation', { name: NAV_TEXT.ariaLabel });
  for (const label of Object.values(NAV_TEXT.sections)) {
    await expect(nav.getByRole('link', { name: label })).toBeVisible();
  }
});
