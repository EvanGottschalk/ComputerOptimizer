import { handle, json } from '@/server/http';
import { services } from '@/server/services';

/** Puts every setting back to its default, and records it in the activity history. */
export function POST() {
  return handle(async () => {
    const { settings, activity } = services();
    const fresh = await settings.reset();
    await activity.append({ action: 'settings-reset', target: 'settings', outcome: 'done' });
    return json(fresh);
  });
}
