'use client';

import type { ReactNode } from 'react';
import { SECTION_TEXT, CLEANUP_TEXT } from '@config/ui_text';
import type { ScanSummaryView } from '@/lib/scanTypes';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import type { IconName } from '@/components/ui/icons';
import { useCleanUp } from './CleanUpContext';
import { ScanProgress } from './ScanProgress';

type Tab = keyof typeof SECTION_TEXT.cleanUp.tabs;

const TAB_ICONS: Record<Tab, IconName> = {
  overview: 'cleanUp',
  explore: 'folderSearch',
  'large-files': 'largeFile',
};

/**
 * Every Clean up tab looks the same until a scan has finished: an invitation to scan, the
 * live progress, or why the last scan stopped. Then the tab's own content shows.
 */
export function ScanGate({
  tab,
  children,
}: {
  tab: Tab;
  children: (scan: ScanSummaryView) => ReactNode;
}) {
  const { scan, loaded, starting, startScan } = useCleanUp();
  if (!loaded) return null;

  const scanButton = (label: string) => (
    <Button variant="primary" icon="scan" disabled={starting} onClick={() => startScan()}>
      {label}
    </Button>
  );

  if (scan?.status === 'running') return <ScanProgress scan={scan} />;
  if (scan?.status === 'done') return <>{children(scan)}</>;

  const copy = SECTION_TEXT.cleanUp.tabs[tab];
  if (scan?.status === 'cancelled' || scan?.status === 'failed') {
    return (
      <EmptyState
        icon="info"
        title={scan.status === 'cancelled' ? CLEANUP_TEXT.scan.cancelled : CLEANUP_TEXT.scan.failed}
        body={scan.error ?? CLEANUP_TEXT.scan.readOnly}
        action={scanButton(CLEANUP_TEXT.scan.rescan)}
      />
    );
  }
  return (
    <EmptyState
      icon={TAB_ICONS[tab]}
      title={copy.emptyTitle}
      body={copy.emptyBody}
      action={scanButton(CLEANUP_TEXT.scan.start)}
    />
  );
}
