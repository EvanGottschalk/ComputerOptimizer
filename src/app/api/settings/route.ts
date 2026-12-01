import { SERVER_TEXT } from '@config/ui_text';
import { settingsPatchSchema } from '@/lib/settingsSchema';
import { errorResponse, handle, HTTP_STATUS, json } from '@/server/http';
import { services } from '@/server/services';
import { checkFolders } from '@/server/settings/folders';

export function GET() {
  return handle(async () => json(await services().settings.load()));
}

/**
 * Partial update, e.g. { "general": { "theme": "light" } }. Needs the session token (proxy).
 * Folder lists must be full local paths; scan locations must exist.
 */
export function PUT(request: Request) {
  return handle(async () => {
    const patch = settingsPatchSchema.parse(await request.json());
    const checked = await checkFolders(patch);
    if ('problem' in checked) {
      const { folder, reason } = checked.problem;
      return errorResponse(
        HTTP_STATUS.badRequest,
        `folder-${reason}`,
        SERVER_TEXT.badFolder[reason](folder),
        checked.problem,
      );
    }
    return json(await services().settings.update(checked.patch));
  });
}
