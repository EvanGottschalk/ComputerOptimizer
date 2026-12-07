import { z } from 'zod';
import { SERVER_TEXT } from '@config/ui_text';
import { errorResponse, handle, HTTP_STATUS, json } from '@/server/http';
import { scanFromParams, type RouteParams } from '@/server/scan/routeHelpers';
import { isStale, summaryView } from '@/server/scan/views';
import { services } from '@/server/services';

export function GET(_request: Request, ctx: RouteParams) {
  return handle(async () => {
    const scan = await scanFromParams(ctx);
    if (scan instanceof Response) return scan;
    const stale = isStale(scan, await services().settings.load());
    return json({ scan: summaryView(scan, stale) });
  });
}

const pauseSchema = z.object({ paused: z.boolean() });

/** Pauses or resumes a running scan: `{ paused }`. Needs the session token (proxy). */
export function PATCH(request: Request, ctx: RouteParams) {
  return handle(async () => {
    const scan = await scanFromParams(ctx);
    if (scan instanceof Response) return scan;
    const { paused } = pauseSchema.parse(await request.json());
    const { scans } = services();
    const changed = paused ? scans.pause(scan.id) : scans.resume(scan.id);
    if (!changed) {
      return errorResponse(HTTP_STATUS.conflict, 'scan-not-running', SERVER_TEXT.scanNotRunning);
    }
    return json({ scan: summaryView(scan) });
  });
}

/** Cancels a running scan. Needs the session token (proxy). */
export function DELETE(_request: Request, ctx: RouteParams) {
  return handle(async () => {
    const scan = await scanFromParams(ctx);
    if (scan instanceof Response) return scan;
    return json({ cancelled: services().scans.cancel(scan.id) });
  });
}
