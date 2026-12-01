import Link from 'next/link';
import { SECTIONS, SIDEBAR } from '@config/ui_config';
import { GAUGE_TEXT } from '@config/ui_text';
import { cn } from '@/lib/cn';
import { formatBytes, toPercent } from '@/lib/format';

export interface DriveUsage {
  drive: string;
  usedBytes: number;
  totalBytes: number;
}

/**
 * The app's one bold element: a vertical "test tube" of the system drive, filled with the
 * thin-film gradient up to the used fraction. It fills once on load.
 * `textClassName` lets the sidebar hide the text in rail mode (CSS only, no layout shift).
 */
export function DriveGauge({
  usage,
  unavailable = false,
  textClassName,
  tall = false,
}: {
  /** null while loading (or when unavailable). */
  usage: DriveUsage | null;
  unavailable?: boolean;
  textClassName?: string;
  tall?: boolean;
}) {
  const tube = cn(
    'relative w-3 shrink-0 overflow-hidden rounded-chip bg-line',
    tall ? 'h-40' : 'h-24',
  );

  if (!usage) {
    return (
      <div className="flex items-end gap-3" aria-busy={!unavailable}>
        <div className={cn(tube, 'border border-dashed border-line-strong bg-transparent')} />
        <p className={cn('text-xs leading-snug text-faint', textClassName)}>
          {unavailable ? GAUGE_TEXT.unavailable : GAUGE_TEXT.noData}
        </p>
      </div>
    );
  }

  const fraction = usage.totalBytes > 0 ? usage.usedBytes / usage.totalBytes : 0;
  const percent = toPercent(fraction);
  const freeBytes = Math.max(0, usage.totalBytes - usage.usedBytes);
  const freeTone =
    fraction >= SIDEBAR.gaugeCriticalAt
      ? 'text-danger'
      : fraction >= SIDEBAR.gaugeWarnAt
        ? 'text-review'
        : 'text-muted';

  return (
    // The link's name is its own text ("Drive C: 83% full, …"), so what screen readers and
    // voice control use matches what is shown.
    <Link
      href={SECTIONS.cleanUp.href}
      title={GAUGE_TEXT.openCleanUp}
      className="group/gauge flex items-end gap-3 rounded-control"
    >
      <div className={tube} aria-hidden>
        <div
          className="film gauge-fill absolute inset-x-0 bottom-0"
          style={{ height: `${percent}%` }}
        />
      </div>
      <div className={cn('min-w-0', textClassName)}>
        <p className="flex items-baseline gap-2">
          <span className="sr-only">{GAUGE_TEXT.srDrive} </span>
          <span className="type-heading text-lg text-ink">{usage.drive}</span>
          <span className="text-sm text-muted">
            {percent}%<span className="sr-only"> {GAUGE_TEXT.srFull}</span>
          </span>
        </p>
        <p className="text-xs text-muted group-hover/gauge:text-ink">
          {GAUGE_TEXT.used(formatBytes(usage.usedBytes), formatBytes(usage.totalBytes))}
        </p>
        <p className={cn('text-xs', freeTone)}>{GAUGE_TEXT.free(formatBytes(freeBytes))}</p>
      </div>
    </Link>
  );
}
