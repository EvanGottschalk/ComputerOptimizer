// Automated accessibility check (axe-core, WCAG 2.1 A + AA) on every screen, in both themes.
// Read-only: it only opens pages.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { PREVIEW_ROUTE, THEME_ATTRIBUTE } from '../../config/ui_config';

const THEME_SETTLE_MS = 500;

const PAGES = [
  '/clean-up',
  '/clean-up?tab=explore',
  '/clean-up?tab=large-files',
  '/speed-up',
  '/speed-up?tab=startup',
  '/speed-up?tab=processes',
  '/settings',
  '/settings?tab=scanning',
  '/settings?tab=safety',
  '/settings?tab=activity',
  '/settings?tab=about',
  PREVIEW_ROUTE,
  '/no-such-page',
];

for (const theme of ['dark', 'light'] as const) {
  for (const url of PAGES) {
    test(`${url} has no accessibility violations (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(url);
      // Let data-driven content arrive (readings, tables, gauge).
      await page.waitForLoadState('networkidle').catch(() => undefined);
      await page.evaluate(([attr, value]) => document.documentElement.setAttribute(attr, value), [
        THEME_ATTRIBUTE,
        theme,
      ] as const);
      await page.waitForTimeout(THEME_SETTLE_MS); // Colours fade on change: measure the end state.
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const summary = results.violations.map(
        (v) =>
          `${v.id} (${v.impact}): ${v.nodes
            .map((n) => n.target.join(' '))
            .slice(0, 3)
            .join(' | ')}`,
      );
      expect(summary).toEqual([]);
    });
  }
}
