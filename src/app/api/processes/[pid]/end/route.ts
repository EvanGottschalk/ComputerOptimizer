// Ends one process. Not reversible, so the page always confirms first. The body names the
// process the user saw; if that pid now belongs to something else, nothing is ended.
import { z } from 'zod';
import { SERVER_TEXT } from '@config/ui_text';
import { errorResponse, handle, HTTP_STATUS, json } from '@/server/http';
import { services } from '@/server/services';
import { endProcess } from '@/server/speedup/processes';

const paramsSchema = z.object({ pid: z.coerce.number().int().positive() });
const bodySchema = z.object({ name: z.string().min(1).max(260) });

const STATUS = {
  'not-allowed': HTTP_STATUS.forbidden,
  gone: HTTP_STATUS.notFound,
  failed: HTTP_STATUS.conflict,
} as const;

export function POST(request: Request, ctx: { params: Promise<{ pid: string }> }) {
  return handle(async () => {
    const { pid } = paramsSchema.parse(await ctx.params);
    const { name } = bodySchema.parse(await request.json());
    const { platform, activity } = services();
    const result = await endProcess(pid, name, {
      list: () => platform.listProcesses(),
      log: activity,
    });
    if (result.outcome === 'ended') return json({ ended: true });
    return errorResponse(
      STATUS[result.outcome],
      result.outcome,
      SERVER_TEXT.processRefused[result.outcome],
    );
  });
}
