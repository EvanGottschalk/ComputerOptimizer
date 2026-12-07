'use client';

import { useState } from 'react';
import { CLEANUP_UI } from '@config/ui_config';
import { CLEANUP_TEXT } from '@config/ui_text';
import { useDrives, type DriveInfo } from '@/hooks/useDrives';
import type { ScanSummaryView } from '@/lib/scanTypes';
import { Button } from '@/components/ui/Button';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { useCleanUp } from './CleanUpContext';

const text = CLEANUP_TEXT.scan;
const DEFAULT_ROOT = '';
const driveRoot = (mount: string) => `${mount}\\`;

/**
 * How far along a running scan is (0..1), or null when the total isn't known. A whole
 * drive is measured against its used space; anything else against the previous scan of the
 * same folders.
 */
export function useScanFraction(scan: ScanSummaryView | null, drives: DriveInfo[]): number | null {
  const { previousTotal } = useCleanUp();
  if (!scan || scan.status !== 'running') return null;
  const drive =
    scan.roots.length === 1
      ? drives.find((d) => driveRoot(d.mount).toLowerCase() === scan.roots[0]!.toLowerCase())
      : undefined;
  const estimate = drive ? drive.totalBytes - drive.freeBytes : previousTotal;
  if (!estimate) return null;
  return Math.min(0.99, scan.progress.bytes / estimate);
}

/** Header actions: what to scan, and Scan / Cancel. */
export function ScanControls() {
  const { scan, starting, startScan, cancelScan, pauseScan, loaded } = useCleanUp();
  const drives = useDrives();
  const [root, setRoot] = useState(DEFAULT_ROOT);
  // True while a pause / resume request is on its way (stops double clicks).
  const [toggling, setToggling] = useState(false);
  const fraction = useScanFraction(scan, drives);

  if (scan?.status === 'running') {
    const togglePause = async () => {
      setToggling(true);
      await pauseScan(!scan.paused);
      setToggling(false);
    };
    return (
      <>
        <ProgressRing
          value={fraction}
          size={CLEANUP_UI.headerRingSize}
          showLabel={false}
          paused={scan.paused}
        />
        <span className="text-sm text-muted" aria-live="polite">
          {scan.paused ? text.paused : text.running}
        </span>
        <Button
          variant="secondary"
          icon={scan.paused ? 'resume' : 'pause'}
          disabled={toggling}
          onClick={togglePause}
        >
          {scan.paused ? text.resume : text.pause}
        </Button>
        <Button variant="secondary" icon="close" onClick={cancelScan}>
          {text.cancel}
        </Button>
      </>
    );
  }

  return (
    <>
      <label className="flex items-center gap-2 text-sm text-muted">
        <span className="sr-only sm:not-sr-only">{text.rootLabel}</span>
        <select
          value={root}
          onChange={(e) => setRoot(e.target.value)}
          className="h-10 rounded-control border border-line-strong bg-panel px-3 text-sm text-ink hover:bg-panel-hover"
        >
          <option value={DEFAULT_ROOT}>{text.defaultRoot}</option>
          {drives.map((d) => (
            <option key={d.mount} value={driveRoot(d.mount)}>
              {text.driveRoot(d.mount, d.label)}
            </option>
          ))}
        </select>
      </label>
      <Button
        variant="primary"
        icon="scan"
        disabled={!loaded || starting}
        onClick={() => startScan(root === DEFAULT_ROOT ? undefined : [root])}
      >
        {starting ? text.starting : scan ? text.rescan : text.start}
      </Button>
    </>
  );
}
