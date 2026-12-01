'use client';

import { useState, type ReactNode } from 'react';
import { COMPONENT_TEXT } from '@config/ui_text';
import { Button } from './Button';
import { useDialog } from './useDialog';

/**
 * Confirmation for any action that changes the computer. Focus starts on Cancel so a stray
 * Enter never confirms. The confirm button repeats the action's name ("Move to Recycle Bin").
 * With `typeToConfirm`, the user must type that word before the button enables.
 */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  tone = 'primary',
  typeToConfirm,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  tone?: 'primary' | 'danger';
  typeToConfirm?: string;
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
        <ConfirmBody
          title={title}
          body={body}
          confirmLabel={confirmLabel}
          tone={tone}
          typeToConfirm={typeToConfirm}
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      )}
    </dialog>
  );
}

/** Mounted only while open, so the typed word starts empty every time. */
function ConfirmBody({
  title,
  body,
  confirmLabel,
  tone,
  typeToConfirm,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  tone: 'primary' | 'danger';
  typeToConfirm?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [typed, setTyped] = useState('');
  const ready = !typeToConfirm || typed.trim().toLowerCase() === typeToConfirm.toLowerCase();

  return (
    <div className="p-6">
      <h2 id="confirm-title" className="type-heading text-lg">
        {title}
      </h2>
      <div className="mt-2 text-sm leading-relaxed text-muted">{body}</div>
      {typeToConfirm && (
        <label className="mt-4 flex flex-col gap-1.5 text-sm text-muted">
          {COMPONENT_TEXT.confirm.typeToConfirm(typeToConfirm)}
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            className="h-10 rounded-control border border-line-strong bg-background px-3 text-ink focus:border-accent focus:outline-none"
          />
        </label>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} autoFocus>
          {COMPONENT_TEXT.confirm.cancel}
        </Button>
        <Button variant={tone} onClick={onConfirm} disabled={!ready}>
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
