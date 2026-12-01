import { z } from 'zod';
import { SERVER_TEXT } from '@config/ui_text';
import { errorResponse, handle, HTTP_STATUS, json } from '@/server/http';
import { resultFromParams, type RouteParams } from '@/server/scan/routeHelpers';
import { treeView } from '@/server/scan/views';

const querySchema = z.object({ node: z.coerce.number().int().min(-1).optional() });

/** One folder of the scan for Explore. ?node=<id> (default: the scan root). */
export function GET(request: Request, ctx: RouteParams) {
  return handle(async () => {
    const found = await resultFromParams(ctx);
    if (found instanceof Response) return found;
    const { node } = querySchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    const view = treeView(found.result, node === undefined || node < 0 ? null : node);
    return view
      ? json(view)
      : errorResponse(HTTP_STATUS.notFound, 'node-not-found', SERVER_TEXT.scanNotFound);
  });
}
