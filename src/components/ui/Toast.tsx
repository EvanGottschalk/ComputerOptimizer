'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { TOAST } from '@config/ui_config';
import { COMPONENT_TEXT } from '@config/ui_text';
import { cn } from '@/lib/cn';
import { Icon } from './icons';

export interface ToastInput {
  message: string;
  tone?: 'neutral' | 'success' | 'error';
  /** Optional single action, e.g. Undo. Runs, then dismisses the toast. */
  action?: { label: string; onClick: () => void };
}

interface ToastItem extends ToastInput {
  id: number;
}

const ToastContext = createContext<((toast: ToastInput) => void) | null>(null);

/** Show a toast from any client component inside <ToastProvider>. */
export function useToast() {
  const push = useContext(ToastContext);
  if (!push) throw new Error('useToast must be used inside <ToastProvider>');
  return push;
}

const TONE_ICON = { neutral: 'info', success: 'check', error: 'info' } as const;
const TONE_CLASS = { neutral: 'text-accent', success: 'text-safe', error: 'text-danger' } as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((all) => all.filter((t) => t.id !== id));
  }, []);

  const push = useCallback((toast: ToastInput) => {
    const id = nextId.current++;
    setToasts((all) => [...all, { ...toast, id }].slice(-TOAST.max));
  }, []);

  const value = useMemo(() => push, [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <section
        aria-label={COMPONENT_TEXT.toast.regionLabel}
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 flex flex-col items-end gap-2 sm:left-auto"
      >
        {toasts.map((t) => (
          <ToastView key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </section>
    </ToastContext.Provider>
  );
}

function ToastView({
  toast,
  onDismiss: dismissById,
}: {
  toast: ToastItem;
  onDismiss: (id: number) => void; // Stable (useCallback), so the timer is not reset by re-renders.
}) {
  const [paused, setPaused] = useState(false);
  const tone = toast.tone ?? 'neutral';
  const { id } = toast;
  const onDismiss = useCallback(() => dismissById(id), [dismissById, id]);

  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(onDismiss, TOAST.durationMs);
    return () => clearTimeout(timer);
  }, [paused, onDismiss]);

  return (
    <div
      role="status"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="toast-in pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-panel border border-line-strong bg-raised py-3 pr-2 pl-4 text-sm text-ink"
    >
      <Icon name={TONE_ICON[tone]} className={cn('shrink-0', TONE_CLASS[tone])} />
      <p className="min-w-0 flex-1">{toast.message}</p>
      {toast.action && (
        <button
          type="button"
          onClick={() => {
            toast.action!.onClick();
            onDismiss();
          }}
          className="rounded-control px-2 py-1 font-medium text-accent hover:bg-accent-soft"
        >
          {toast.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label={COMPONENT_TEXT.toast.dismiss}
        className="rounded-control p-1 text-faint hover:bg-panel-hover hover:text-ink"
      >
        <Icon name="close" size="sm" />
      </button>
    </div>
  );
}
