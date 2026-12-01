import type { ReactNode } from 'react';
import { APP_TEXT } from '@config/ui_text';
import { ToastProvider } from '@/components/ui/Toast';
import { Sidebar } from './Sidebar';

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <a
        href="#content"
        className="sr-only z-50 rounded-control bg-accent px-3 py-2 text-accent-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {APP_TEXT.skipToContent}
      </a>
      <div className="min-h-dvh sm:flex">
        {/* Drive data arrives with the local server (Phase 2/3); until then the gauge shows its empty state. */}
        <Sidebar drive={null} />
        <main id="content" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
    </ToastProvider>
  );
}
