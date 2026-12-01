import type { ReactNode } from 'react';
import { SECTIONS, type SectionId } from '@config/ui_config';
import { SECTION_TEXT } from '@config/ui_text';
import { resolveTab } from '@/lib/sections';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageContainer } from './PageContainer';
import { SectionHeader } from './SectionHeader';

/**
 * A section page: header + tabs, then either the tab's real content (once built) or its
 * empty state. Pages pass `content` for tabs that exist; others fall back to the empty state.
 */
export function SectionView<S extends SectionId>({
  section,
  requestedTab,
  actions,
  content = {},
}: {
  section: S;
  requestedTab: unknown;
  actions?: ReactNode;
  content?: Partial<Record<string, ReactNode>>;
}) {
  const tab = resolveTab(section, requestedTab) as string;
  const copy = (
    SECTION_TEXT[section].tabs as Record<string, { emptyTitle: string; emptyBody: string }>
  )[tab];

  return (
    <PageContainer>
      <SectionHeader section={section} activeTab={tab} actions={actions} />
      <div className="mt-8">
        {content[tab] ??
          (copy && (
            <EmptyState
              icon={SECTIONS[section].icon}
              title={copy.emptyTitle}
              body={copy.emptyBody}
            />
          ))}
      </div>
    </PageContainer>
  );
}
