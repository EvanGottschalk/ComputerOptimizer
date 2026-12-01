'use client';

import type { ReactNode } from 'react';
import { COMPONENT_TEXT } from '@config/ui_text';
import { Button } from './Button';
import { useDialog } from './useDialog';

/**
 * Right-hand panel for reviewing a list before acting on it (the Review & Clean drawer in
 * Phase 3 is built on this). Full width on small screens.
 */
export function Drawer({
  open,
  title,
  description,
  children,
  footer,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
}) {
  const { ref, onBackdropClick } = useDialog(open, onClose);

  return (
    <dialog
      ref={ref}
      onClick={onBackdropClick}
      aria-labelledby="drawer-title"
      className="drawer-slide fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-[min(var(--co-drawer-width),100vw)] max-w-none border-l border-line-strong bg-raised p-0 text-ink"
    >
      {open && (
        <div className="flex h-full flex-col">
          <header className="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
            <div className="min-w-0">
              <h2 id="drawer-title" className="type-heading text-lg">
                {title}
              </h2>
              {description && <p className="mt-1 text-sm text-muted">{description}</p>}
            </div>
            <Button
              variant="ghost"
              size="sm"
              icon="close"
              aria-label={COMPONENT_TEXT.drawer.close}
              onClick={onClose}
              className="px-2"
            />
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">{children}</div>
          {footer && <footer className="border-t border-line px-6 py-4">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}
