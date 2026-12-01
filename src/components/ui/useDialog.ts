'use client';

import { useEffect, useRef, type MouseEvent } from 'react';

/**
 * Drives a native <dialog> from a boolean. Native modal dialogs give us focus trapping,
 * Esc-to-close, inert background, and a ::backdrop for free.
 */
export function useDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // The dialog closes itself on Esc; tell the owner so its state stays in sync.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const handle = () => onClose();
    dialog.addEventListener('close', handle);
    return () => dialog.removeEventListener('close', handle);
  }, [onClose]);

  /** Close when the backdrop (the dialog element itself, outside its content) is clicked. */
  const onBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  return { ref, onBackdropClick };
}
