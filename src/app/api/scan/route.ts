import { stat } from 'node:fs/promises';
import { z } from 'zod';
import { SCAN_REQUEST } from '@config/app_config';
import { SERVER_TEXT } from '@config/ui_text';
import { errorResponse, handle, HTTP_STATUS, json } from '@/server/http';
import { normalizeWindowsPath } from '@/server/safety/pathGuard';
import { isStale, summaryView } from '@/server/scan/views';
import { defaultScanRoots, services } from '@/server/services';

const bodySchema = z.object({
  roots: z.array(z.string().min(1)).min(1).max(SCAN_REQUEST.maxRoots).optional(),
});

/** The latest scan (running or finished), or { scan: null }. */
export function GET() {
  return handle(async () => {
    const { scans, settings } = services();
    const scan = scans.latest();
    if (!scan) return json({ scan: null });
    return json({ scan: summaryView(scan, isStale(scan, await settings.load())) });
  });
}

/** Starts a scan of { roots } (default: Settings › Scanning roots, else your user folder). */
export function POST(request: Request) {
  return handle(async () => {
    const text = await request.text();
    const body = bodySchema.parse(text.trim() === '' ? {} : JSON.parse(text));
    const roots = body.roots ?? (await defaultScanRoots());

    for (const root of roots) {
      const normalized = normalizeWindowsPath(root);
      const isFolder =
        normalized.ok &&
        (await stat(root).then(
          (s) => s.isDirectory(),
          () => false,
        ));
      if (!isFolder) {
        return errorResponse(HTTP_STATUS.badRequest, 'bad-root', SERVER_TEXT.badRoot(root));
      }
    }

    const scan = await services().scans.start(roots);
    return json({ scan: summaryView(scan) });
  });
}
