import { handle, json } from '@/server/http';
import { snapshot } from '@/server/speedup/snapshot';

/** CPU, memory, system drive and uptime. Cheap: safe to poll every couple of seconds. */
export function GET() {
  return handle(async () => json(await snapshot()));
}
