/**
 * Runs before every request (pages, API, assets). Refuses anything that isn't addressed to
 * this app on loopback, comes from another website, or changes state without the session
 * token. See src/server/security/requestGuard.ts for the rules.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { SECURITY } from '@config/app_config';
import { SERVER_TEXT } from '@config/ui_text';
import { checkRequest } from '@/server/security/requestGuard';
import { currentPolicy, requestFacts } from '@/server/security/policy';

const FORBIDDEN = 403;

export function proxy(request: NextRequest) {
  const failure = checkRequest(requestFacts(request), currentPolicy());
  if (!failure) return NextResponse.next();

  const message = SERVER_TEXT.forbidden[failure];
  if (request.nextUrl.pathname.startsWith(SECURITY.apiPrefix)) {
    return NextResponse.json({ error: { code: failure, message } }, { status: FORBIDDEN });
  }
  return new NextResponse(message, { status: FORBIDDEN });
}
