// Turns a startup app on or off for the current user (reversible: the response carries the
// activity id to undo it with).
import { z } from 'zod';
import { handle } from '@/server/http';
import { services } from '@/server/services';
import { changeResponse } from '@/server/speedup/api';
import { setStartupEnabled } from '@/server/speedup/changes';

const paramsSchema = z.object({ id: z.string().regex(/^[0-9a-f]{16}$/) });
const bodySchema = z.object({ enabled: z.boolean() });

export function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = paramsSchema.parse(await ctx.params);
    const { enabled } = bodySchema.parse(await request.json());
    const { platform, activity } = services();
    return changeResponse(await setStartupEnabled(id, enabled, { platform, log: activity }));
  });
}
