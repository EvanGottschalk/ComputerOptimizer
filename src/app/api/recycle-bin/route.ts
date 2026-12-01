// Information only: V1 never empties the Recycle Bin (the user does that in Windows).
import { handle, json } from '@/server/http';
import { services } from '@/server/services';

export function GET() {
  return handle(async () => json(await services().platform.recycleBinInfo()));
}
