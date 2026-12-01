import type { SuggestionsView } from '@/lib/scanTypes';
import { handle, json } from '@/server/http';
import { resultFromParams, type RouteParams } from '@/server/scan/routeHelpers';
import { categoriesView } from '@/server/scan/views';
import { services } from '@/server/services';

/** Cleanup suggestions by category, plus the Recycle Bin (information only). */
export function GET(_request: Request, ctx: RouteParams) {
  return handle(async () => {
    const found = await resultFromParams(ctx);
    if (found instanceof Response) return found;
    const recycleBin = await services()
      .platform.recycleBinInfo()
      .catch(() => null);
    const view: SuggestionsView = {
      scanId: found.scan.id,
      categories: categoriesView(found.result),
      recycleBin,
    };
    return json(view);
  });
}
