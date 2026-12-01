import { connection } from 'next/server';
import { SESSION_TOKEN_META } from '@config/app_config';
import { getSessionToken } from '@/server/security/sessionToken';

/**
 * Puts this launch's session token into the page so the UI can send it back on changes.
 * Rendered per request (never at build time), so each launch gets its own token.
 * Other websites can't read it: the browser's same-origin rule and the proxy's Host check
 * stop them loading this page.
 */
export async function SessionTokenMeta() {
  await connection();
  return <meta name={SESSION_TOKEN_META} content={getSessionToken()} />;
}
