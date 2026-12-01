import { SERVER_TEXT } from '@config/ui_text';
import { errorResponse, HTTP_STATUS } from '@/server/http';
import { services } from '@/server/services';
import type { Scan, ScanResult } from './scanManager';

export type RouteParams = { params: Promise<{ id: string }> };

/** The scan named in the URL, or a 404 response. */
export async function scanFromParams(ctx: RouteParams): Promise<Scan | Response> {
  const { id } = await ctx.params;
  const scan = services().scans.get(id);
  return scan ?? errorResponse(HTTP_STATUS.notFound, 'scan-not-found', SERVER_TEXT.scanNotFound);
}

/** The finished result of the scan in the URL, or an error response. */
export async function resultFromParams(
  ctx: RouteParams,
): Promise<{ scan: Scan; result: ScanResult } | Response> {
  const scan = await scanFromParams(ctx);
  if (scan instanceof Response) return scan;
  if (!scan.result) {
    return errorResponse(HTTP_STATUS.conflict, 'scan-not-ready', SERVER_TEXT.scanNotReady);
  }
  return { scan, result: scan.result };
}
