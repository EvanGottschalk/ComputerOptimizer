import { z } from 'zod';
import { ACTIVITY } from '@config/app_config';
import type { ActivityPageView } from '@/lib/settingsTypes';
import { handle, json } from '@/server/http';
import { services } from '@/server/services';

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(ACTIVITY.maxPageSize).optional(),
  before: z.string().max(64).optional(),
});

/**
 * Newest first. ?limit=50&before=<id of the last entry you have>
 * Each entry says whether it was undone and whether it can still be.
 */
export function GET(request: Request) {
  return handle(async () => {
    const params = Object.fromEntries(new URL(request.url).searchParams);
    const { activity } = services();
    const [page, undone] = await Promise.all([
      activity.list(querySchema.parse(params)),
      activity.undoneIds(),
    ]);
    const view: ActivityPageView = {
      nextBefore: page.nextBefore,
      entries: page.entries.map(({ undo, ...e }) => ({
        ...e,
        undone: undone.has(e.id),
        canUndo: Boolean(undo) && !undone.has(e.id) && !e.undoOf,
      })),
    };
    return json(view);
  });
}
