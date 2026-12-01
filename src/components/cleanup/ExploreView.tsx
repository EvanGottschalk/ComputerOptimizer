'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { API_ROUTES } from '@config/app_config';
import { CLEANUP_UI, SECTIONS, TAB_QUERY_KEY } from '@config/ui_config';
import { CLEANUP_TEXT } from '@config/ui_text';
import { api } from '@/lib/apiClient';
import { cn } from '@/lib/cn';
import { formatBytes, formatCount, toPercent } from '@/lib/format';
import type { ScanSummaryView, TreeEntryView, TreeView } from '@/lib/scanTypes';
import { squarify } from '@/lib/treemap';
import { Icon } from '@/components/ui/icons';
import { useCleanUp } from './CleanUpContext';
import { ScanGate } from './ScanGate';

const text = CLEANUP_TEXT.explore;

export function ExploreView() {
  return <ScanGate tab="explore">{(scan) => <Explore scan={scan} />}</ScanGate>;
}

const entryName = (e: TreeEntryView) => (e.kind === 'rest' ? text.rest : e.name);
const entryKey = (e: TreeEntryView, i: number) => `${e.kind}-${e.nodeId ?? e.name}-${i}`;

function Explore({ scan }: { scan: ScanSummaryView }) {
  const { version } = useCleanUp();
  const [nodeId, setNodeId] = useState<number | null>(null);
  const [view, setView] = useState<TreeView | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get<TreeView>(API_ROUTES.scanTree(scan.id, nodeId))
      .then((v) => !cancelled && setView(v))
      .catch(() => !cancelled && setNodeId(null));
    return () => {
      cancelled = true;
    };
  }, [scan.id, nodeId, version]);

  if (!view) return null;
  const open = (e: TreeEntryView) => {
    if (e.kind === 'folder' && e.nodeId !== null && !e.skipped) setNodeId(e.nodeId);
  };
  const largestHere = `${SECTIONS.cleanUp.href}?${TAB_QUERY_KEY}=large-files&${
    CLEANUP_UI.locationQueryKey
  }=${encodeURIComponent(view.path)}`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={text.allRoots}>
          <ol className="flex flex-wrap items-center gap-1 text-sm">
            {view.crumbs.map((c, i) => {
              const last = i === view.crumbs.length - 1;
              return (
                <li key={c.nodeId} className="flex items-center gap-1">
                  {i > 0 && <Icon name="chevron" size="sm" className="text-faint" />}
                  {last ? (
                    <span aria-current="location" className="font-medium text-ink">
                      {c.name}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setNodeId(c.nodeId)}
                      className="rounded-control px-1 text-muted hover:text-ink"
                    >
                      {c.name}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
        {view.path && (
          <Link
            href={largestHere}
            className="inline-flex items-center gap-1.5 rounded-control text-sm text-accent hover:underline"
          >
            <Icon name="largeFile" size="sm" />
            {text.showLargest}
          </Link>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
        <Treemap view={view} onOpen={open} />
        <ul
          aria-label={text.listLabel}
          className="flex flex-col overflow-y-auto rounded-panel border border-line bg-panel"
          style={{ maxHeight: CLEANUP_UI.treemapHeight }}
        >
          {view.entries.map((e, i) => {
            const canOpen = e.kind === 'folder' && !e.skipped;
            const body = (
              <>
                <span className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon
                      name={e.kind === 'file' ? 'file' : 'folder'}
                      size="sm"
                      className={cn('shrink-0', canOpen ? 'text-accent' : 'text-faint')}
                    />
                    <span className={cn('truncate', e.kind === 'rest' ? 'text-muted' : 'text-ink')}>
                      {entryName(e)}
                    </span>
                  </span>
                  <span className="shrink-0 text-muted tabular-nums">{formatBytes(e.bytes)}</span>
                </span>
                <span className="mt-1.5 block h-1 overflow-hidden rounded-chip bg-line" aria-hidden>
                  <span
                    className="block h-full rounded-chip bg-accent/70"
                    style={{ width: `${toPercent(view.bytes > 0 ? e.bytes / view.bytes : 0)}%` }}
                  />
                </span>
                <span className="mt-1 block text-xs text-faint">
                  {e.skipped ? text.skipped[e.skipped] : text.files(formatCount(e.files))}
                </span>
              </>
            );
            return (
              <li key={entryKey(e, i)} className="border-b border-line last:border-b-0">
                {canOpen ? (
                  <button
                    type="button"
                    onClick={() => open(e)}
                    className="block w-full px-4 py-2.5 text-left hover:bg-panel-hover"
                  >
                    {/* Named "Open <folder> …": the visible text, with the action read first. */}
                    <span className="sr-only">{text.openPrefix} </span>
                    {body}
                  </button>
                ) : (
                  <div className="px-4 py-2.5">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** Folder contents as rectangles sized by space used. Folders can be clicked to go inside. */
function Treemap({ view, onOpen }: { view: TreeView; onOpen: (e: TreeEntryView) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const height = CLEANUP_UI.treemapHeight;
  const gap = CLEANUP_UI.treemapGap;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const tiles = squarify(view.entries, (e) => e.bytes, { x: 0, y: 0, w: width, h: height });

  return (
    <div
      ref={ref}
      role="group"
      aria-label={text.mapLabel(view.crumbs.at(-1)?.name ?? '')}
      className="relative overflow-hidden rounded-panel border border-line bg-panel"
      style={{ height }}
    >
      {tiles.map((t, i) => {
        const e = t.item;
        const canOpen = e.kind === 'folder' && !e.skipped;
        const labelled =
          t.w >= CLEANUP_UI.treemapLabelMinWidth && t.h >= CLEANUP_UI.treemapLabelMinHeight;
        const style = {
          left: t.x + gap / 2,
          top: t.y + gap / 2,
          width: Math.max(0, t.w - gap),
          height: Math.max(0, t.h - gap),
        };
        const className = cn(
          'absolute flex flex-col items-start overflow-hidden rounded-control p-2 text-left',
          e.kind === 'folder' && !e.skipped && 'bg-accent-soft hover:bg-accent/25',
          e.kind === 'file' && 'bg-panel-hover',
          e.kind === 'rest' && 'bg-line/50',
          e.skipped && 'border border-dashed border-line-strong bg-transparent',
        );
        const label = labelled && (
          <>
            {canOpen && <span className="sr-only">{text.openPrefix} </span>}
            <span className="w-full truncate text-xs font-medium text-ink">{entryName(e)}</span>
            <span className="text-xs text-muted tabular-nums">{formatBytes(e.bytes)}</span>
          </>
        );
        const title = `${entryName(e)}, ${formatBytes(e.bytes)}`;
        return canOpen ? (
          <button
            key={entryKey(e, i)}
            type="button"
            title={title}
            // Tiles too small for a label get a name; labelled tiles are named by their text.
            aria-label={labelled ? undefined : text.open(e.name)}
            onClick={() => onOpen(e)}
            className={className}
            style={style}
          >
            {label}
          </button>
        ) : (
          <div key={entryKey(e, i)} title={title} className={className} style={style}>
            {label}
          </div>
        );
      })}
    </div>
  );
}
