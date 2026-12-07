// Speed up's change flows (toggle + Undo, power plan switch, End task), with the server's
// answers simulated by Playwright. NOTHING on this computer changes: the requests never
// reach the real server. The test checks exactly what the page sends.
import { expect, test, type Page, type Route } from '@playwright/test';
import { SPEEDUP_TEXT } from '../../config/ui_text';

const ACTIVITY_ID = '11111111-2222-4333-8444-555555555555';

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
}

/** Records every request to a path and answers it. */
async function fake(page: Page, pattern: string, answer: (route: Route) => Promise<void>) {
  const seen: { method: string; body: unknown }[] = [];
  await page.route(pattern, async (route) => {
    const req = route.request();
    seen.push({ method: req.method(), body: req.postDataJSON() });
    await answer(route);
  });
  return seen;
}

test('turning a startup app off shows Undo, and Undo sends the undo request', async ({ page }) => {
  let enabled = true;
  const item = () => ({
    id: 'abcdef0123456789',
    name: 'Demo Chat',
    command: '"C:\\Demo\\chat.exe" --background',
    publisher: 'Demo Inc.',
    source: 'registry',
    location: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
    scope: 'user',
    enabled,
  });
  await fake(page, '**/api/startup', (route) => json(route, { items: [item()] }));
  const toggles = await fake(page, '**/api/startup/*/toggle', (route) => {
    enabled = (route.request().postDataJSON() as { enabled: boolean }).enabled;
    return json(route, { activityId: ACTIVITY_ID });
  });
  const undos = await fake(page, `**/api/activity/${ACTIVITY_ID}/undo`, (route) => {
    enabled = true;
    return json(route, { activityId: 'x' });
  });

  await page.goto('/speed-up?tab=startup');
  const sw = page.getByRole('switch', { name: SPEEDUP_TEXT.startup.toggle('Demo Chat') });
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await sw.click();

  await expect(page.getByText(SPEEDUP_TEXT.startup.turnedOff('Demo Chat'))).toBeVisible();
  expect(toggles).toEqual([{ method: 'POST', body: { enabled: false } }]);
  await expect(sw).toHaveAttribute('aria-checked', 'false');

  await page.getByRole('button', { name: SPEEDUP_TEXT.undo }).click();
  await expect(page.getByText(SPEEDUP_TEXT.undone)).toBeVisible();
  expect(undos).toHaveLength(1);
  await expect(sw).toHaveAttribute('aria-checked', 'true');
});

test('a refused change shows the server’s reason and leaves the switch as it was', async ({
  page,
}) => {
  await fake(page, '**/api/startup', (route) =>
    json(route, {
      items: [
        {
          id: 'abcdef0123456789',
          name: 'Demo Chat',
          command: 'chat.exe',
          publisher: '',
          source: 'registry',
          location: 'HKCU\\Run',
          scope: 'user',
          enabled: true,
        },
      ],
    }),
  );
  await fake(page, '**/api/startup/*/toggle', (route) =>
    json(route, { error: { code: 'not-found', message: 'That item no longer exists.' } }, 404),
  );
  await page.goto('/speed-up?tab=startup');
  const sw = page.getByRole('switch', { name: SPEEDUP_TEXT.startup.toggle('Demo Chat') });
  await sw.click();
  await expect(page.getByText('That item no longer exists.')).toBeVisible();
  await expect(sw).toHaveAttribute('aria-checked', 'true');
});

test('switching the power plan sends the chosen plan and offers Undo', async ({ page }) => {
  let active = 'balanced';
  const plans = () => [
    {
      guid: '381b4222-f694-41f0-9685-ff5bb260df2e',
      name: 'Balanced',
      active: active === 'balanced',
    },
    {
      guid: 'a1841308-3541-4fab-bc81-f71556f20b4a',
      name: 'Power saver',
      active: active === 'saver',
    },
  ];
  const posts = await fake(page, '**/api/power', (route) => {
    if (route.request().method() === 'POST') {
      active = 'saver';
      return json(route, { activityId: ACTIVITY_ID });
    }
    return json(route, { plans: plans() });
  });

  await page.goto('/speed-up');
  await page.getByRole('button', { name: SPEEDUP_TEXT.power.use }).click();
  await expect(page.getByText(SPEEDUP_TEXT.power.switched('Power saver'))).toBeVisible();
  await expect(page.getByRole('button', { name: SPEEDUP_TEXT.undo })).toBeVisible();
  expect(posts.filter((p) => p.method === 'POST')).toEqual([
    { method: 'POST', body: { guid: 'a1841308-3541-4fab-bc81-f71556f20b4a' } },
  ]);
});

test('End task asks first, then sends the name it showed', async ({ page }) => {
  await fake(page, '**/api/processes', (route) =>
    json(route, {
      processes: [
        { pid: 4242, name: 'DemoGame', cpuPercent: 40, memoryBytes: 2e9, canEnd: true },
        { pid: 4, name: 'System', cpuPercent: 1, memoryBytes: 1e6, canEnd: false },
      ],
    }),
  );
  const ends = await fake(page, '**/api/processes/4242/end', (route) =>
    json(route, { ended: true }),
  );

  await page.goto('/speed-up?tab=processes');
  await page.getByRole('button', { name: 'End task DemoGame' }).click();
  const dialog = page.getByRole('dialog', {
    name: SPEEDUP_TEXT.processes.confirmTitle('DemoGame'),
  });
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  expect(ends).toHaveLength(0); // Nothing sent before confirming.
  await dialog.getByRole('button', { name: SPEEDUP_TEXT.processes.end }).click();
  await expect(page.getByText(SPEEDUP_TEXT.processes.ended('DemoGame'))).toBeVisible();
  expect(ends).toEqual([{ method: 'POST', body: { name: 'DemoGame' } }]);
  await expect(page.getByRole('button', { name: /End task System/ })).toHaveCount(0);
});

test('processes of one program share one line that expands, and End task ends them all', async ({
  page,
}) => {
  const proc = (pid: number, cpuPercent: number) => ({
    pid,
    name: 'DemoBrowser',
    cpuPercent,
    memoryBytes: 1e8,
    canEnd: true,
  });
  await fake(page, '**/api/processes', (route) =>
    json(route, { processes: [proc(501, 3), proc(502, 2), proc(503, 1.5)] }),
  );
  const ends = await fake(page, '**/api/processes/end-group', (route) =>
    json(route, { counts: { ended: 3, 'not-allowed': 0, gone: 0, failed: 0 } }),
  );

  await page.goto('/speed-up?tab=processes');
  const grid = page.getByRole('grid', { name: SPEEDUP_TEXT.processes.tableLabel });
  const line = grid.getByRole('row').filter({ hasText: SPEEDUP_TEXT.processes.count(3) });
  await expect(line).toHaveCount(1);
  await expect(line).toContainText('6.5%'); // Readings are summed.
  await expect(grid.getByRole('row').filter({ hasText: '502' })).toHaveCount(0); // Collapsed.

  await line.getByRole('button', { name: SPEEDUP_TEXT.processes.expand('DemoBrowser') }).click();
  await expect(
    line.getByRole('button', { name: SPEEDUP_TEXT.processes.collapse('DemoBrowser') }),
  ).toHaveAttribute('aria-expanded', 'true');
  for (const pid of ['501', '502', '503']) {
    await expect(grid.getByRole('row').filter({ hasText: pid })).toHaveCount(1);
  }

  await line.getByRole('button', { name: /^End task DemoBrowser \(all 3/ }).click();
  const dialog = page.getByRole('dialog', {
    name: SPEEDUP_TEXT.processes.confirmGroupTitle('DemoBrowser', 3),
  });
  await dialog.getByRole('button', { name: SPEEDUP_TEXT.processes.end }).click();
  await expect(page.getByText(SPEEDUP_TEXT.processes.endedSome('DemoBrowser', 3, 3))).toBeVisible();
  expect(ends).toEqual([{ method: 'POST', body: { name: 'DemoBrowser', pids: [501, 502, 503] } }]);
});

test('End task buttons show the pointing-hand cursor', async ({ page }) => {
  await fake(page, '**/api/processes', (route) =>
    json(route, {
      processes: [{ pid: 4242, name: 'DemoGame', cpuPercent: 40, memoryBytes: 2e9, canEnd: true }],
    }),
  );
  await page.goto('/speed-up?tab=processes');
  const end = page.getByRole('button', { name: 'End task DemoGame' });
  await expect(end).toHaveCSS('cursor', 'pointer');
});
