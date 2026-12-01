import { handle, json } from '@/server/http';
import { resultFromParams, type RouteParams } from '@/server/scan/routeHelpers';
import { largeFilesView } from '@/server/scan/views';

/** The biggest files found (up to SCAN.largestFilesCount); the page filters and sorts them. */
export function GET(_request: Request, ctx: RouteParams) {
  return handle(async () => {
    const found = await resultFromParams(ctx);
    if (found instanceof Response) return found;
    return json({ files: largeFilesView(found.result) });
  });
}
