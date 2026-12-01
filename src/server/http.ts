// Small helpers so every API route answers in the same shape:
//   success: the data itself       error: { error: { code, message, issues? } }
import { connection } from 'next/server';
import { ZodError } from 'zod';
import { SERVER_TEXT } from '@config/ui_text';
import { PlatformError } from './platform/runPowerShell';

export const HTTP_STATUS = {
  badRequest: 400,
  forbidden: 403,
  notFound: 404,
  conflict: 409,
  internal: 500,
  badGateway: 502,
} as const;

export function json(data: unknown, init?: ResponseInit): Response {
  return Response.json(data, {
    ...init,
    headers: { 'Cache-Control': 'no-store', ...init?.headers },
  });
}

export function errorResponse(status: number, code: string, message: string, issues?: unknown) {
  return json({ error: { code, message, ...(issues ? { issues } : {}) } }, { status });
}

/** Runs a route body and turns known failures into clean JSON errors. */
export async function handle(run: () => Promise<Response>): Promise<Response> {
  // Live system data: never prerender at build time, always answer per request.
  await connection();
  try {
    return await run();
  } catch (error) {
    if (error instanceof ZodError) {
      return errorResponse(
        HTTP_STATUS.badRequest,
        'invalid-input',
        SERVER_TEXT.invalidInput,
        error.issues,
      );
    }
    if (error instanceof SyntaxError) {
      return errorResponse(HTTP_STATUS.badRequest, 'invalid-json', SERVER_TEXT.invalidJson);
    }
    console.error(error);
    if (error instanceof PlatformError) {
      return errorResponse(HTTP_STATUS.badGateway, 'platform-failed', SERVER_TEXT.platformFailed);
    }
    return errorResponse(HTTP_STATUS.internal, 'internal', SERVER_TEXT.internal);
  }
}
