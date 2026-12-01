import { APP_NAME, APP_VERSION } from '@config/app_config';
import { json } from '@/server/http';

export function GET() {
  return json({ ok: true, name: APP_NAME, version: APP_VERSION });
}
