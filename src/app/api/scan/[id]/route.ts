import { handle, json } from '@/server/http';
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

/** Cancels a running scan. Needs the session token (proxy). */
export function DELETE(_request: Request, ctx: RouteParams) {
  return handle(async () => {
    const scan = await scanFromParams(ctx);
    if (scan instanceof Response) return scan;
    return json({ cancelled: services().scans.cancel(scan.id) });
  });
}
