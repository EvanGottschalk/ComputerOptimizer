import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

// Route helpers call Next's connection() (render per request); outside a request it's a no-op.
vi.mock('next/server', () => ({ connection: async () => undefined }));

const { handle, json, errorResponse } = await import('@/server/http');
const { PlatformError } = await import('@/server/platform/runPowerShell');

describe('API responses', () => {
  it('never caches answers', async () => {
    const res = json({ a: 1 });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ a: 1 });
  });

  it('shapes errors as { error: { code, message } }', async () => {
    const res = errorResponse(404, 'x', 'Not here');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { code: 'x', message: 'Not here' } });
  });

  it.each<[string, () => never, number, string]>([
    ['invalid input', () => z.object({ a: z.string() }).parse({}) as never, 400, 'invalid-input'],
    ['invalid JSON', () => JSON.parse('{') as never, 400, 'invalid-json'],
    [
      'Windows failing',
      () => {
        throw new PlatformError('boom', 'drives');
      },
      502,
      'platform-failed',
    ],
    [
      'anything else',
      () => {
        throw new Error('surprise');
      },
      500,
      'internal',
    ],
  ])('turns %s into a clean error', async (_label, fail, status, code) => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = await handle(async () => fail());
    quiet.mockRestore();
    expect(res.status).toBe(status);
    const body = await res.json();
    expect(body.error.code).toBe(code);
    expect(typeof body.error.message).toBe('string');
    // Internal details (stack traces, paths) never reach the browser.
    expect(JSON.stringify(body)).not.toMatch(/surprise|boom|at .*\.ts/);
  });

  it('passes successful answers through', async () => {
    const res = await handle(async () => json({ ok: true }));
    expect(res.status).toBe(200);
  });
});
