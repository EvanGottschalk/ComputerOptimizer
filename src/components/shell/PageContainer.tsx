import type { ReactNode } from 'react';

/** Left-aligned content column with the app's standard page padding. */
export function PageContainer({ children }: { children: ReactNode }) {
  return (
    <div className="w-full max-w-[var(--co-content-max-width)] px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
      {children}
    </div>
  );
}
