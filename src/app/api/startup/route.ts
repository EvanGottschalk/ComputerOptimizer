import { handle, json } from '@/server/http';
import { services } from '@/server/services';
import { startupView } from '@/server/speedup/api';

/** Programs that start with Windows, with their enabled state and publisher. */
export function GET() {
  return handle(async () => {
    const items = await services().platform.listStartupItems();
    return json({ items: items.map(startupView) });
  });
}
