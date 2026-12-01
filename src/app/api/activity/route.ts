import { z } from 'zod';
import { ACTIVITY } from '@config/app_config';
import { handle, json } from '@/server/http';
import { services } from '@/server/services';

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(ACTIVITY.maxPageSize).optional(),
  before: z.string().max(64).optional(),
});

/** Newest first. ?limit=50&before=<id of the last entry you have> */
export function GET(request: Request) {
  return handle(async () => {
    const params = Object.fromEntries(new URL(request.url).searchParams);
    return json(await services().activity.list(querySchema.parse(params)));
  });
}
