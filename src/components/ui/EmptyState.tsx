import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from './icons';

/** An empty screen is an invitation to act: say what goes here and how to get it. */
export function EmptyState({
  icon,
  title,
  body,
  action,
  className,
}: {
  icon: IconName;
  title: string;
  body: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-start gap-4 rounded-panel border border-dashed border-line-strong px-6 py-10 sm:flex-row sm:px-8',
        className,
      )}
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-control bg-accent-soft text-accent">
        <Icon name={icon} size="lg" />
      </span>
      <div className="min-w-0">
        <h2 className="type-heading text-lg text-ink">{title}</h2>
        <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-pretty text-muted">{body}</p>
        {action && <div className="mt-5">{action}</div>}
      </div>
    </div>
  );
}
