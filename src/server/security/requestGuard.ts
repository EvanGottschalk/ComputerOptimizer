/**
 * Decides whether a request may reach the app. Pure function (no Next.js types), so it is
 * fully unit-testable; src/proxy.ts feeds it the real request.
 *
 *  - Host must be one of our loopback names + port   → blocks DNS rebinding.
 *  - Origin, when sent, must be our own origin       → blocks other websites.
 *  - Sec-Fetch-Site, when sent, must be same-origin for API calls and anything that
 *    changes state                                    → blocks other websites (belt and braces).
 *  - Anything that can change state needs the per-launch session token.
 */
import type { SERVER_TEXT } from '@config/ui_text';

export type SecurityFailure = keyof typeof SERVER_TEXT.forbidden;

export interface RequestFacts {
  method: string;
  /** URL path, e.g. "/api/drives". */
  path: string;
  host: string | null;
  origin: string | null;
  secFetchSite: string | null;
  token: string | null;
}

export interface SecurityPolicy {
  hostnames: readonly string[];
  port: number;
  scheme: string;
  safeMethods: readonly string[];
  allowedFetchSites: readonly string[];
  apiPrefix: string;
  token: string;
}

/** Compares two strings in time that doesn't depend on where they first differ. */
export function constantTimeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export function allowedHosts(policy: SecurityPolicy): string[] {
  return policy.hostnames.map((h) => `${h}:${policy.port}`.toLowerCase());
}

export function allowedOrigins(policy: SecurityPolicy): string[] {
  return allowedHosts(policy).map((h) => `${policy.scheme}://${h}`);
}

/** Returns null when the request is allowed, otherwise why it was refused. */
export function checkRequest(req: RequestFacts, policy: SecurityPolicy): SecurityFailure | null {
  if (!req.host || !allowedHosts(policy).includes(req.host.toLowerCase())) return 'bad-host';

  if (req.origin !== null && !allowedOrigins(policy).includes(req.origin.toLowerCase())) {
    return 'bad-origin';
  }

  const isSafeMethod = policy.safeMethods.includes(req.method.toUpperCase());
  const isApi = req.path.startsWith(policy.apiPrefix);

  // Following a link to the app from another site is fine (it can't read the page), but
  // other sites may never call the API or send anything that changes state.
  if (
    (isApi || !isSafeMethod) &&
    req.secFetchSite !== null &&
    !policy.allowedFetchSites.includes(req.secFetchSite)
  ) {
    return 'cross-site';
  }

  if (!isSafeMethod) {
    if (!req.token) return 'missing-token';
    if (!constantTimeEqual(req.token, policy.token)) return 'bad-token';
  }

  return null;
}
