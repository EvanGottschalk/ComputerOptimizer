import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function StatCard({
  label,
  value,
  hint,
  badge,
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  badge?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('rounded-panel border border-line bg-panel px-5 py-4', className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{label}</p>
        {badge}
      </div>
      <p className="type-heading mt-2 text-3xl text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-faint">{hint}</p>}
    </div>
  );
}
