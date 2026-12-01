import { ALLOWED_HOSTNAMES, APP_PORT, SECURITY, SESSION_TOKEN_HEADER } from '@config/app_config';
import type { RequestFacts, SecurityPolicy } from './requestGuard';
import { getSessionToken } from './sessionToken';

/** The policy for this running server. */
export function currentPolicy(): SecurityPolicy {
  return {
    hostnames: ALLOWED_HOSTNAMES,
    port: APP_PORT,
    scheme: SECURITY.scheme,
    safeMethods: SECURITY.safeMethods,
    allowedFetchSites: SECURITY.allowedFetchSites,
    apiPrefix: SECURITY.apiPrefix,
    token: getSessionToken(),
  };
}

/** Pulls the facts the guard needs out of a standard Request. */
export function requestFacts(req: Request): RequestFacts {
  return {
    method: req.method,
    path: new URL(req.url).pathname,
    host: req.headers.get('host'),
    origin: req.headers.get('origin'),
    secFetchSite: req.headers.get('sec-fetch-site'),
    token: req.headers.get(SESSION_TOKEN_HEADER),
  };
}
