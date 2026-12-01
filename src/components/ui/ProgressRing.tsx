import { useId } from 'react';
import { PROGRESS_RING } from '@config/ui_config';
import { COMPONENT_TEXT } from '@config/ui_text';
import { toPercent } from '@/lib/format';

/** Circular progress (0..1) drawn with the thin-film gradient. Used for scan progress. */
export function ProgressRing({
  value,
  size = PROGRESS_RING.size,
  showLabel = true,
}: {
  value: number;
  size?: number;
  showLabel?: boolean;
}) {
  const gradientId = useId();
  const percent = toPercent(value);
  const stroke = PROGRESS_RING.stroke;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-label={COMPONENT_TEXT.progress(percent)}
      className="relative inline-grid place-items-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--co-film-a)' }} />
            <stop offset="55%" style={{ stopColor: 'var(--co-film-b)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--co-film-c)' }} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-line"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke={`url(#${gradientId})`}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - percent / 100)}
          style={{ transition: 'stroke-dashoffset var(--co-duration-base) var(--co-ease-out)' }}
        />
      </svg>
      {showLabel && <span className="absolute text-xs font-medium text-ink">{percent}%</span>}
    </div>
  );
}
