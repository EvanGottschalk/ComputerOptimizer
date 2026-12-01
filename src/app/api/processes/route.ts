import { handle, json } from '@/server/http';
import { services } from '@/server/services';

/** The busiest processes (CPU % since the previous call, memory, and whether it can be ended). */
export function GET() {
  return handle(async () => {
    const { platform, processCpu } = services();
    return json({ processes: processCpu(await platform.listProcesses()) });
  });
}
