// Moves chosen items to the Recycle Bin. The page sends item ids from this scan, never
// paths: the server looks up each path itself, and the pathGuard checks every one.
import { z } from 'zod';
import { SCAN_REQUEST } from '@config/app_config';
import type { CleanResultView } from '@/lib/scanTypes';
import { handle, json } from '@/server/http';
import { resultFromParams, type RouteParams } from '@/server/scan/routeHelpers';
import { guardContextFor, services } from '@/server/services';

const bodySchema = z.object({
  itemIds: z.array(z.string().min(1).max(64)).min(1).max(SCAN_REQUEST.maxItemsPerClean),
});

export function POST(request: Request, ctx: RouteParams) {
  return handle(async () => {
    const found = await resultFromParams(ctx);
    if (found instanceof Response) return found;
    const { itemIds } = bodySchema.parse(await request.json());
    // Today's guard: folders protected in Settings since the scan are respected too.
    const guard = await guardContextFor(found.scan.roots);
    const summary = await services().scans.clean(found.scan.id, itemIds, undefined, guard);
    const view: CleanResultView = {
      results: summary!.results.map(({ id, path, bytes, outcome, reason }) => ({
        id,
        path,
        bytes,
        outcome,
        ...(reason ? { reason } : {}),
      })),
      movedBytes: summary!.movedBytes,
      counts: summary!.counts,
    };
    return json(view);
  });
}
