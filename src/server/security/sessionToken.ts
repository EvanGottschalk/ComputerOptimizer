import { randomBytes } from 'node:crypto';
import { SESSION_TOKEN_BYTES, SESSION_TOKEN_ENV } from '@config/app_config';

// Shared through globalThis so the proxy and the route handlers (separate bundles, same
// process) always agree on the token.
const KEY = Symbol.for('computer-optimizer.session-token');
type TokenHolder = { [KEY]?: string };

/** Minimum length of a token taken from the environment (base64url of 32 bytes is 43). */
const MIN_ENV_TOKEN_LENGTH = 32;

/**
 * The per-launch session token. `npm start` / `npm run dev` generate one and pass it in
 * the environment; if the server was started some other way, one is generated here.
 */
export function getSessionToken(env: Record<string, string | undefined> = process.env): string {
  const fromEnv = env[SESSION_TOKEN_ENV];
  if (fromEnv && fromEnv.length >= MIN_ENV_TOKEN_LENGTH) return fromEnv;
  const holder = globalThis as TokenHolder;
  holder[KEY] ??= newSessionToken();
  return holder[KEY];
}

export function newSessionToken(): string {
  return randomBytes(SESSION_TOKEN_BYTES).toString('base64url');
}
