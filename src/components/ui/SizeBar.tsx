import { formatBytes, toPercent } from '@/lib/format';

/** One row of a "what uses space" breakdown: label, size, and a bar relative to `max`. */
export function SizeBar({ label, bytes, max }: { label: string; bytes: number; max: number }) {
  const percent = toPercent(max > 0 ? bytes / max : 0);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="truncate text-ink">{label}</span>
        <span className="shrink-0 text-muted">{formatBytes(bytes)}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-chip bg-line" aria-hidden>
        <div className="h-full rounded-chip bg-accent/70" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
