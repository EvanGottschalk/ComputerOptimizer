// Ends every process of one program (a grouped line on the Processes screen). Not reversible,
// so the page always confirms first. The body names the program the user saw and its pids;
// a pid that now belongs to something else is left alone.
import { z } from 'zod';
import { PROCESSES } from '@config/speedup_config';
import { SERVER_TEXT } from '@config/ui_text';
import { errorResponse, handle, HTTP_STATUS, json } from '@/server/http';
import { services } from '@/server/services';
import { endProcessGroup } from '@/server/speedup/processes';

const bodySchema = z.object({
  name: z.string().min(1).max(260),
  pids: z.array(z.number().int().positive()).min(1).max(PROCESSES.maxGroupEnd),
});

export function POST(request: Request) {
  return handle(async () => {
    const { name, pids } = bodySchema.parse(await request.json());
    const { platform, activity } = services();
    const counts = await endProcessGroup(pids, name, {
      list: () => platform.listProcesses(),
      log: activity,
    });
    if (counts.ended > 0) return json({ counts });
    // Nothing ended: report the most telling reason.
    const outcome =
      counts.failed > 0 ? 'failed' : counts['not-allowed'] > 0 ? 'not-allowed' : 'gone';
    const status = {
      failed: HTTP_STATUS.conflict,
      'not-allowed': HTTP_STATUS.forbidden,
      gone: HTTP_STATUS.notFound,
    }[outcome];
    return errorResponse(status, outcome, SERVER_TEXT.processRefused[outcome]);
  });
}
