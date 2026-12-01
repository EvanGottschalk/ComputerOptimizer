// The local server's safety core, tested against the real running server.
import http from 'node:http';
import { expect, test } from '@playwright/test';
import {
  API_ROUTES,
  APP_HOST,
  APP_PORT,
  SESSION_TOKEN_HEADER,
  SESSION_TOKEN_META,
} from '../../config/app_config';

/** Raw request, so headers a browser would never let a page forge (Host) can be set. */
function rawRequest(
  path: string,
  { method = 'GET', headers = {} }: { method?: string; headers?: Record<string, string> } = {},
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: APP_HOST, port: APP_PORT, path, method, headers }, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('the drive gauge shows the system drive', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/clean-up');
  await expect(page.getByRole('link', { name: /^Drive [A-Z]: is \d+% full$/ })).toBeVisible();
});

test('the API answers its own page', async ({ request }) => {
  const health = await request.get(API_ROUTES.health);
  expect(health.ok()).toBe(true);
  const drives = await (await request.get(API_ROUTES.drives)).json();
  expect(drives.drives.some((d: { isSystem: boolean }) => d.isSystem)).toBe(true);
});

test('a DNS-rebinding Host is refused for pages and the API', async () => {
  for (const path of ['/clean-up', API_ROUTES.drives]) {
    const res = await rawRequest(path, { headers: { Host: `evil.example:${APP_PORT}` } });
    expect(res.status, path).toBe(403);
  }
});

test('another website cannot call the API', async () => {
  const res = await rawRequest(API_ROUTES.settings, {
    headers: { Origin: 'https://evil.example', 'Sec-Fetch-Site': 'cross-site' },
  });
  expect(res.status).toBe(403);
  expect(JSON.parse(res.body).error.code).toBe('bad-origin');
});

test('changes need the session token from the page', async ({ page }) => {
  await page.goto('/settings');
  const token = await page.locator(`meta[name="${SESSION_TOKEN_META}"]`).getAttribute('content');
  expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);

  const put = (headers: Record<string, string>) =>
    page.evaluate(
      async ({ url, headers }) => {
        const res = await fetch(url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ scanning: { oldDownloadDays: 60 } }),
        });
        return { status: res.status, body: await res.json() };
      },
      { url: API_ROUTES.settings, headers },
    );

  expect((await put({})).status).toBe(403);
  expect((await put({ [SESSION_TOKEN_HEADER]: 'x'.repeat(43) })).body.error.code).toBe('bad-token');
  const ok = await put({ [SESSION_TOKEN_HEADER]: token! });
  expect(ok.status).toBe(200);
  expect(ok.body.scanning.oldDownloadDays).toBe(60);
});

test('invalid settings are rejected with a clear error', async ({ page }) => {
  await page.goto('/settings');
  const token = await page.locator(`meta[name="${SESSION_TOKEN_META}"]`).getAttribute('content');
  const res = await page.evaluate(
    async ({ url, header, token }) => {
      const r = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', [header]: token },
        body: '{"general":{"theme":"neon"}}',
      });
      return { status: r.status, body: await r.json() };
    },
    { url: API_ROUTES.settings, header: SESSION_TOKEN_HEADER, token: token! },
  );
  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('invalid-input');
});
