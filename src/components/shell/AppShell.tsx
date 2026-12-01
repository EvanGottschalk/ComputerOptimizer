import type { ReactNode } from 'react';
import { APP_TEXT } from '@config/ui_text';
import type { Settings } from '@/lib/settingsSchema';
import { ToastProvider } from '@/components/ui/Toast';
import { SettingsProvider } from './SettingsProvider';
import { Sidebar } from './Sidebar';

export function AppShell({
  initialSettings,
  children,
}: {
  initialSettings: Settings;
  children: ReactNode;
}) {
  return (
    <ToastProvider>
      <SettingsProvider initial={initialSettings}>
        <a
          href="#content"
          className="sr-only z-50 rounded-control bg-accent px-3 py-2 text-accent-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          {APP_TEXT.skipToContent}
        </a>
        <div className="min-h-dvh sm:flex">
          <Sidebar />
          <main id="content" className="min-w-0 flex-1">
            {children}
          </main>
        </div>
      </SettingsProvider>
    </ToastProvider>
  );
}
