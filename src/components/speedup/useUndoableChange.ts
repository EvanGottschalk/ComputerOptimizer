'use client';

import { useCallback } from 'react';
import { API_ROUTES } from '@config/app_config';
import { SPEEDUP_TEXT } from '@config/ui_text';
import { api, ApiError } from '@/lib/apiClient';
import type { ChangeResultView } from '@/lib/speedupTypes';
import { useToast } from '@/components/ui/Toast';

/**
 * Runs a reversible change, then shows a toast with Undo. `after` runs after the change and
 * again after an undo, so the screen can refresh.
 */
export function useUndoableChange() {
  const toast = useToast();
  return useCallback(
    async (change: () => Promise<ChangeResultView>, message: string, after: () => void) => {
      try {
        const { activityId } = await change();
        after();
        toast({
          tone: 'success',
          message,
          action: {
            label: SPEEDUP_TEXT.undo,
            onClick: () => {
              api
                .post(API_ROUTES.activityUndo(activityId))
                .then(() => toast({ message: SPEEDUP_TEXT.undone }))
                .catch((error: unknown) =>
                  toast({
                    tone: 'error',
                    message: error instanceof ApiError ? error.message : String(error),
                  }),
                )
                .finally(after);
            },
          },
        });
      } catch (error) {
        after();
        toast({
          tone: 'error',
          message: error instanceof ApiError ? error.message : String(error),
        });
      }
    },
    [toast],
  );
}
