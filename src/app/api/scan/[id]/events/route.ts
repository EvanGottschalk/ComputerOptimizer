// Server-Sent Events: live progress of one scan.
//   event: progress   data: ScanSummaryView   (throttled)
//   event: finished   data: ScanSummaryView   (then the stream closes)
import { SCAN } from '@config/cleanup_config';
import { handle } from '@/server/http';
import { scanFromParams, type RouteParams } from '@/server/scan/routeHelpers';
import { summaryView } from '@/server/scan/views';
import { services } from '@/server/services';

export function GET(request: Request, ctx: RouteParams) {
  return handle(async () => {
    const scan = await scanFromParams(ctx);
    if (scan instanceof Response) return scan;

    const encoder = new TextEncoder();
    let unsubscribe = () => {};
    let keepAlive: ReturnType<typeof setInterval> | undefined;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        let closed = false;
        const send = (event: string) => {
          if (closed) return;
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(summaryView(scan))}\n\n`),
          );
        };
        const close = () => {
          if (closed) return;
          closed = true;
          clearInterval(keepAlive);
          unsubscribe();
          controller.close();
        };

        send('progress');
        if (scan.status !== 'running') {
          send('finished');
          close();
          return;
        }
        unsubscribe = services().scans.subscribe(scan.id, (e) => {
          send(e.type === 'finished' ? 'finished' : 'progress');
          if (e.type === 'finished') close();
        });
        // An SSE comment line: ignored by the browser, but keeps an idle (paused) stream open.
        keepAlive = setInterval(() => {
          if (!closed) controller.enqueue(encoder.encode(': keep-alive\n\n'));
        }, SCAN.keepAliveMs);
        request.signal.addEventListener('abort', close);
      },
      cancel() {
        clearInterval(keepAlive);
        unsubscribe();
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-store',
        Connection: 'keep-alive',
      },
    });
  });
}
