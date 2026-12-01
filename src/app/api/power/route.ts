import { z } from 'zod';
import { handle, json } from '@/server/http';
import { services } from '@/server/services';
import { changeResponse } from '@/server/speedup/api';
import { setPowerPlan } from '@/server/speedup/changes';

const bodySchema = z.object({
  guid: z
    .string()
    .regex(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/),
});

/** The power plans on this computer and which is active. */
export function GET() {
  return handle(async () => json({ plans: await services().platform.listPowerPlans() }));
}

/** Switches to { guid } (one of the listed plans). Reversible via the returned activity id. */
export function POST(request: Request) {
  return handle(async () => {
    const { guid } = bodySchema.parse(await request.json());
    const { platform, activity } = services();
    return changeResponse(await setPowerPlan(guid, { platform, log: activity }));
  });
}
