import { z } from 'zod';
import { handle } from '@/server/http';
import { services } from '@/server/services';
import { changeResponse } from '@/server/speedup/api';
import { undoChange } from '@/server/speedup/changes';

const paramsSchema = z.object({ id: z.uuid() });

/** Undoes a reversible change (startup app toggle, power plan switch). Each only once. */
export function POST(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = paramsSchema.parse(await ctx.params);
    const { platform, activity } = services();
    return changeResponse(await undoChange(id, { platform, log: activity }));
  });
}
