import { handle, json } from '@/server/http';
import { services } from '@/server/services';

export function GET() {
  return handle(async () => json({ drives: await services().platform.listDrives() }));
}
