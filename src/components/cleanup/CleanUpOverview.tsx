'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { SECTIONS, TAB_QUERY_KEY, CLEANUP_UI } from '@config/ui_config';
import { CLEANUP_TEXT } from '@config/ui_text';
import { useDrives } from '@/hooks/useDrives';
import { cn } from '@/lib/cn';
import { formatBytes, formatCount, toPercent } from '@/lib/format';
import type { CategoryView, ScanSummaryView, SuggestionsView } from '@/lib/scanTypes';
import { Button } from '@/components/ui/Button';
import { Icon, type IconName } from '@/components/ui/icons';
import { SafetyBadge } from '@/components/ui/SafetyBadge';
import { useCleanUp } from './CleanUpContext';
import { ScanGate } from './ScanGate';

const text = CLEANUP_TEXT.overview;
const LARGE_FILES_HREF = `${SECTIONS.cleanUp.href}?${TAB_QUERY_KEY}=large-files`;

export function CleanUpOverview() {
  return <ScanGate tab="overview">{(scan) => <Overview scan={scan} />}</ScanGate>;
}

function Overview({ scan }: { scan: ScanSummaryView }) {
  const { suggestions, openReview, version, startScan, starting } = useCleanUp();
  const drives = useDrives(version);
  if (!suggestions) return null;

  const safe = suggestions.categories.filter((c) => c.safety === 'safe');
  const safeBytes = safe.reduce((s, c) => s + c.bytes, 0);
  const reviewBytes = suggestions.categories
    .filter((c) => c.safety === 'review')
    .reduce((s, c) => s + c.bytes, 0);
  const scannedAt = new Date(scan.finishedAt ?? scan.startedAt).toLocaleString(
    undefined,
    CLEANUP_UI.scannedAtFormat,
  );

  return (
    <div className="flex flex-col gap-10">
      {scan.stale && (
        <p
          role="status"
          className="-mb-4 flex flex-wrap items-center gap-3 rounded-control bg-review-soft px-4 py-3 text-sm text-review"
        >
          <Icon name="info" size="sm" />
          <span className="flex-1">{text.stale}</span>
          <Button size="sm" icon="scan" disabled={starting} onClick={() => startScan(scan.roots)}>
            {CLEANUP_TEXT.scan.rescan}
          </Button>
        </p>
      )}
      {/* The answer first: how much can go, safely. */}
      <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-muted">
            {CLEANUP_TEXT.scan.finishedAt(scannedAt)}
            {', '}
            {CLEANUP_TEXT.scan.scannedWhat(
              formatCount(scan.progress.files),
              formatBytes(scan.totalBytes),
            )}
          </p>
          <h2 className="type-title mt-3 text-ink">
            {safeBytes > 0 ? text.headline(formatBytes(safeBytes)) : text.headlineNone}
          </h2>
          {reviewBytes > 0 && (
            <p className="mt-3 text-muted">{text.reviewMore(formatBytes(reviewBytes))}</p>
          )}
          {scan.progress.errors > 0 && (
            <p className="mt-2 text-xs text-faint">
              {CLEANUP_TEXT.scan.errors(formatCount(scan.progress.errors))}
            </p>
          )}
        </div>
        {safeBytes > 0 && (
          <Button
            variant="primary"
            icon="safe"
            onClick={() =>
              openReview({
                title: CLEANUP_TEXT.review.titleSafe,
                items: safe.flatMap((c) => c.items),
                preselect: 'safe',
              })
            }
          >
            {text.reviewSafe}
          </Button>
        )}
      </section>

      {drives.length > 0 && (
        <section aria-labelledby="drives-title">
          <h2 id="drives-title" className="type-heading text-base text-ink">
            {text.drivesTitle}
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {drives.map((d) => {
              const used = d.totalBytes - d.freeBytes;
              return (
                <li key={d.mount} className="rounded-panel border border-line bg-panel px-5 py-4">
                  <div className="flex items-center gap-2 text-sm text-ink">
                    <Icon name="drive" size="sm" className="text-muted" />
                    {CLEANUP_TEXT.scan.driveRoot(d.mount, d.label)}
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-chip bg-line" aria-hidden>
                    <div
                      className="film h-full rounded-chip"
                      style={{ width: `${toPercent(used / d.totalBytes)}%` }}
                    />
                  </div>
                  <div className="mt-2 flex justify-between gap-3 text-xs text-muted tabular-nums">
                    <span>{text.driveUsed(formatBytes(used), formatBytes(d.totalBytes))}</span>
                    <span>{text.driveFree(formatBytes(d.freeBytes))}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="categories-title">
        <h2 id="categories-title" className="type-heading text-base text-ink">
          {text.categoriesTitle}
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {suggestions.categories.map((c) => (
            <CategoryCard key={c.id} category={c} />
          ))}
          <RecycleBinCard info={suggestions.recycleBin} />
        </ul>
      </section>
    </div>
  );
}

function CardShell({
  icon,
  title,
  body,
  size,
  meta,
  badge,
  action,
  empty = false,
}: {
  icon: IconName;
  title: string;
  body: string;
  size: string;
  meta: string;
  badge?: ReactNode;
  action?: ReactNode;
  empty?: boolean;
}) {
  return (
    <li
      className={cn(
        'flex flex-col rounded-panel border border-line bg-panel p-5',
        empty && 'bg-transparent',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-9 place-items-center rounded-control bg-accent-soft text-accent">
          <Icon name={icon} />
        </span>
        {badge}
      </div>
      <h3 className="type-heading mt-4 text-base text-ink">{title}</h3>
      <p
        className={cn('type-heading mt-1 text-2xl tabular-nums', empty ? 'text-faint' : 'text-ink')}
      >
        {size}
      </p>
      <p className="text-xs text-muted">{meta}</p>
      <p className="mt-3 flex-1 text-sm leading-relaxed text-pretty text-muted">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </li>
  );
}

function CategoryCard({ category }: { category: CategoryView }) {
  const { openReview } = useCleanUp();
  const copy = CLEANUP_TEXT.categories[category.id];
  const empty = category.count === 0;
  const icon = CLEANUP_UI.categoryIcons[category.id] as IconName;

  const action = empty ? null : category.id === 'largeFiles' ? (
    <Link
      href={LARGE_FILES_HREF}
      className="inline-flex h-8 items-center gap-1.5 rounded-control border border-line-strong bg-panel px-3 text-sm font-medium text-ink hover:bg-panel-hover"
    >
      {text.openLargeFiles}
      <Icon name="chevron" size="sm" />
    </Link>
  ) : (
    <Button
      size="sm"
      onClick={() =>
        openReview({
          title: CLEANUP_TEXT.review.titleCategory(copy.title),
          items: category.items,
          preselect: 'safe',
        })
      }
    >
      {text.review}
    </Button>
  );

  return (
    <CardShell
      icon={icon}
      title={copy.title}
      body={copy.body}
      size={empty ? text.nothingHere : formatBytes(category.bytes)}
      meta={empty ? '' : text.items(formatCount(category.count))}
      badge={category.safety !== 'protected' && <SafetyBadge safety={category.safety} />}
      action={action}
      empty={empty}
    />
  );
}

function RecycleBinCard({ info }: { info: SuggestionsView['recycleBin'] }) {
  const copy = CLEANUP_TEXT.categories.recycleBin;
  return (
    <CardShell
      icon={CLEANUP_UI.categoryIcons.recycleBin as IconName}
      title={copy.title}
      body={copy.body}
      size={info ? formatBytes(info.bytes) : text.unknownSize}
      meta={info ? text.items(formatCount(info.items)) : ''}
      empty={!info || info.items === 0}
    />
  );
}
