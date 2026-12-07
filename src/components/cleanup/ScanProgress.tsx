'use client';

import { CLEANUP_UI } from '@config/ui_config';
import { CLEANUP_TEXT } from '@config/ui_text';
import { useDrives } from '@/hooks/useDrives';
import { formatBytes, formatCount } from '@/lib/format';
import type { ScanSummaryView } from '@/lib/scanTypes';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { useScanFraction } from './ScanControls';

const text = CLEANUP_TEXT.scan;

/** The running scan: how much it has read so far, and where it is now. */
export function ScanProgress({ scan }: { scan: ScanSummaryView }) {
  const drives = useDrives();
  const fraction = useScanFraction(scan, drives);
  const { files, bytes, currentPath } = scan.progress;

  return (
    <section
      aria-live="polite"
      className="flex flex-col gap-6 rounded-panel border border-line bg-panel p-6 sm:flex-row sm:items-center"
    >
      <ProgressRing value={fraction} size={CLEANUP_UI.panelRingSize} paused={scan.paused} />
      <div className="min-w-0 flex-1">
        <p className="type-heading text-2xl text-ink tabular-nums">
          {text.progress(formatCount(files), formatBytes(bytes))}
        </p>
        <p className="mt-2 truncate font-mono text-xs text-faint" title={currentPath}>
          <span className="font-sans text-muted">{scan.paused ? text.paused : text.current} </span>
          {currentPath}
        </p>
        <p className="mt-4 text-sm text-muted">{scan.paused ? text.pausedNote : text.readOnly}</p>
      </div>
    </section>
  );
}
