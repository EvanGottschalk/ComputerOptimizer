'use client';

import type { ReactNode } from 'react';
import { COMPONENT_TEXT } from '@config/ui_text';
import { Button } from './Button';
import { useDialog } from './useDialog';

/**
 * Confirmation for any action that changes the computer. Focus starts on Cancel so a stray
 * Enter never confirms. The confirm button repeats the action's name ("Move to Recycle Bin").
 */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  tone = 'primary',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { ref, onBackdropClick } = useDialog(open, onCancel);

  return (
    <dialog
      ref={ref}
      onClick={onBackdropClick}
      aria-labelledby="confirm-title"
      className="dialog-pop m-auto w-[min(var(--co-dialog-width),calc(100vw-2rem))] rounded-panel border border-line-strong bg-panel p-0 text-ink"
    >
      {open && (
        <div className="p-6">
          <h2 id="confirm-title" className="type-heading text-lg">
            {title}
          </h2>
          <div className="mt-2 text-sm leading-relaxed text-muted">{body}</div>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={onCancel} autoFocus>
              {COMPONENT_TEXT.confirm.cancel}
            </Button>
            <Button variant={tone} onClick={onConfirm}>
              {confirmLabel}
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
