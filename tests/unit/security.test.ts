import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it } from 'vitest';
import { APP_PORT, SESSION_TOKEN_ENV, SESSION_TOKEN_HEADER } from '@config/app_config';
import {
  checkRequest,
  constantTimeEqual,
  type RequestFacts,
  type SecurityPolicy,
} from '@/server/security/requestGuard';
import { currentPolicy } from '@/server/security/policy';
import { getSessionToken, newSessionToken } from '@/server/security/sessionToken';
import { proxy } from '@/proxy';

const TOKEN = 'a'.repeat(43);
const policy: SecurityPolicy = {
  hostnames: ['127.0.0.1', 'localhost'],
  port: 4710,
  scheme: 'http',
  safeMethods: ['GET', 'HEAD', 'OPTIONS'],
  allowedFetchSites: ['same-origin', 'none'],
  apiPrefix: '/api/',
  token: TOKEN,
};

const base: RequestFacts = {
  method: 'GET',
  path: '/api/drives',
  host: '127.0.0.1:4710',
  origin: null,
  secFetchSite: null,
  token: null,
};

describe('checkRequest', () => {
  it.each<[string, Partial<RequestFacts>, ReturnType<typeof checkRequest>]>([
    ['plain GET', {}, null],
    ['localhost host', { host: 'LOCALHOST:4710' }, null],
    ['same-origin fetch', { origin: 'http://127.0.0.1:4710', secFetchSite: 'same-origin' }, null],
    ['typed in address bar', { path: '/clean-up', secFetchSite: 'none' }, null],
    ['link from another site to a page', { path: '/clean-up', secFetchSite: 'cross-site' }, null],
    ['POST with token', { method: 'POST', token: TOKEN, origin: 'http://localhost:4710' }, null],

    ['missing host', { host: null }, 'bad-host'],
    ['DNS rebinding host', { host: 'evil.example:4710' }, 'bad-host'],
    ['wrong port', { host: '127.0.0.1:3000' }, 'bad-host'],
    ['LAN address', { host: '192.168.1.20:4710' }, 'bad-host'],
    ['other website origin', { origin: 'https://evil.example' }, 'bad-origin'],
    ['opaque origin', { origin: 'null' }, 'bad-origin'],
    ['https on our host', { origin: 'https://127.0.0.1:4710' }, 'bad-origin'],
    ['cross-site API read', { secFetchSite: 'cross-site' }, 'cross-site'],
    ['same-site API read', { secFetchSite: 'same-site' }, 'cross-site'],
    [
      'cross-site page POST',
      { method: 'POST', path: '/clean-up', secFetchSite: 'cross-site', token: TOKEN },
      'cross-site',
    ],
    ['POST without token', { method: 'POST' }, 'missing-token'],
    ['DELETE without token', { method: 'delete' }, 'missing-token'],
    ['PUT with wrong token', { method: 'PUT', token: 'b'.repeat(43) }, 'bad-token'],
    ['POST with short token', { method: 'POST', token: 'a' }, 'bad-token'],
  ])('%s', (_label, over, expected) => {
    expect(checkRequest({ ...base, ...over }, policy)).toBe(expected);
  });
});

describe('constantTimeEqual', () => {
  it('compares exactly', () => {
    expect(constantTimeEqual('abc', 'abc')).toBe(true);
    expect(constantTimeEqual('abc', 'abd')).toBe(false);
    expect(constantTimeEqual('abc', 'abcd')).toBe(false);
    expect(constantTimeEqual('', '')).toBe(true);
  });
});

describe('session token', () => {
  const saved = process.env[SESSION_TOKEN_ENV];
  afterEach(() => {
    if (saved === undefined) delete process.env[SESSION_TOKEN_ENV];
    else process.env[SESSION_TOKEN_ENV] = saved;
  });

  it('uses the launcher-provided token', () => {
    expect(getSessionToken({ [SESSION_TOKEN_ENV]: TOKEN })).toBe(TOKEN);
  });

  it('ignores a too-short token and generates a stable one instead', () => {
    const a = getSessionToken({ [SESSION_TOKEN_ENV]: 'short' });
    const b = getSessionToken({});
    expect(a).toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(43);
  });

  it('generates unpredictable tokens', () => {
    expect(newSessionToken()).not.toBe(newSessionToken());
    expect(newSessionToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});

describe('proxy (Next.js request → response)', () => {
  const url = (p: string) => `http://127.0.0.1:${APP_PORT}${p}`;

  function request(p: string, init: { method?: string; headers?: Record<string, string> } = {}) {
    return new NextRequest(url(p), {
      method: init.method ?? 'GET',
      headers: { host: `127.0.0.1:${APP_PORT}`, ...init.headers },
    });
  }

  it('lets a normal request through', () => {
    const res = proxy(request('/api/drives'));
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });

  it('refuses a rebinding attack on a page with plain text', async () => {
    const res = proxy(request('/clean-up', { headers: { host: `evil.example:${APP_PORT}` } }));
    expect(res.status).toBe(403);
    expect(await res.text()).toMatch(/not addressed to this app/);
  });

  it('refuses an API change without the token with JSON', async () => {
    const res = proxy(request('/api/settings', { method: 'PUT' }));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: 'missing-token' } });
  });

  it('accepts an API change with the current token', () => {
    const token = currentPolicy().token;
    const res = proxy(
      request('/api/settings', { method: 'PUT', headers: { [SESSION_TOKEN_HEADER]: token } }),
    );
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });
});
