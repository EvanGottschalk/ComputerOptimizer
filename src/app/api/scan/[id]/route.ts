import { handle, json } from '@/server/http';
import { scanFromParams, type RouteParams } from '@/server/scan/routeHelpers';
import { summaryView } from '@/server/scan/views';
import { services } from '@/server/services';

export function GET(_request: Request, ctx: RouteParams) {
  return handle(async () => {
    const scan = await scanFromParams(ctx);
    return scan instanceof Response ? scan : json({ scan: summaryView(scan) });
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
