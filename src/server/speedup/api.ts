// Glue between the Speed up routes and the services: views and error responses.
import { SERVER_TEXT } from '@config/ui_text';
import type { ChangeResultView, StartupItemView } from '@/lib/speedupTypes';
import { errorResponse, HTTP_STATUS, json } from '@/server/http';
import type { StartupItem } from '@/server/platform/types';
import type { ChangeOutcome } from './changes';

export function startupView(item: StartupItem): StartupItemView {
  const { id, name, command, publisher, source, location, scope, enabled } = item;
  return { id, name, command, publisher, source, location, scope, enabled };
}

const CHANGE_STATUS = {
  'not-found': HTTP_STATUS.notFound,
  'admin-required': HTTP_STATUS.forbidden,
  unchanged: HTTP_STATUS.conflict,
  'not-undoable': HTTP_STATUS.conflict,
  'already-undone': HTTP_STATUS.conflict,
} as const;

/** 200 { activityId } for a change, or the matching error. */
export function changeResponse(result: ChangeOutcome): Response {
  if (result.ok) {
    const view: ChangeResultView = { activityId: result.entry.id };
    return json(view);
  }
  return errorResponse(
    CHANGE_STATUS[result.code],
    result.code,
    SERVER_TEXT.changeRefused[result.code],
  );
}
