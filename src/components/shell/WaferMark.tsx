import { useId } from 'react';

/**
 * Logo mark: a silicon wafer (circle with the orientation flat at the bottom) with a faint die
 * grid. Ties the brand to the cleanroom concept.
 */
export function WaferMark({ size = 28 }: { size?: number }) {
  const clipId = useId();
  const wafer = 'M6 20 A10 10 0 1 1 18 20 Z';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0">
      <defs>
        <clipPath id={clipId}>
          <path d={wafer} />
        </clipPath>
      </defs>
      <path d={wafer} className="fill-accent-soft" />
      <g clipPath={`url(#${clipId})`} className="stroke-accent/50" strokeWidth={0.75}>
        {[8, 12, 16].map((v) => (
          <g key={v}>
            <line x1={v} y1={0} x2={v} y2={24} />
            <line x1={0} y1={v} x2={24} y2={v} />
          </g>
        ))}
      </g>
      <path d={wafer} fill="none" className="stroke-accent" strokeWidth={1.5} />
    </svg>
  );
}
