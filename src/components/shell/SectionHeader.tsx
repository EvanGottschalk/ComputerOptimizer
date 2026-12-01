import Link from 'next/link';
import type { ReactNode } from 'react';
import { SECTIONS, TAB_QUERY_KEY, type SectionId } from '@config/ui_config';
import { NAV_TEXT, SECTION_TEXT } from '@config/ui_text';
import { cn } from '@/lib/cn';

/**
 * Section title (expanded-width type), one-line description, optional actions, and URL-driven
 * tabs (?tab=...). Tabs are links, so back/forward and deep links work.
 */
export function SectionHeader<S extends SectionId>({
  section,
  activeTab,
  actions,
}: {
  section: S;
  activeTab: string;
  actions?: ReactNode;
}) {
  const text = SECTION_TEXT[section];
  const tabs = SECTIONS[section].tabs as readonly string[];
  const tabText = text.tabs as Record<string, { label: string }>;

  return (
    <header>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="min-w-0">
          <h1 className="type-title text-ink">{text.title}</h1>
          <p className="mt-3 max-w-prose text-muted">{text.description}</p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
      </div>

      <nav aria-label={NAV_TEXT.tabsLabel(text.title)} className="mt-8 border-b border-line">
        <ul className="-mb-px flex gap-6 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = tab === activeTab;
            return (
              <li key={tab} className="shrink-0">
                <Link
                  href={`${SECTIONS[section].href}?${TAB_QUERY_KEY}=${tab}`}
                  aria-current={isActive ? 'page' : undefined}
                  scroll={false}
                  className={cn(
                    'inline-block border-b-2 pt-1 pb-3 text-sm transition-colors duration-[var(--co-duration-fast)]',
                    isActive
                      ? 'border-accent text-ink'
                      : 'border-transparent text-muted hover:border-line-strong hover:text-ink',
                  )}
                >
                  {tabText[tab]?.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
