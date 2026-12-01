import { handle, json } from '@/server/http';
import { services } from '@/server/services';

export function GET() {
  return handle(async () => json(await services().settings.load()));
}

/** Partial update, e.g. { "general": { "theme": "light" } }. Needs the session token (proxy). */
export function PUT(request: Request) {
  return handle(async () => json(await services().settings.update(await request.json())));
}
