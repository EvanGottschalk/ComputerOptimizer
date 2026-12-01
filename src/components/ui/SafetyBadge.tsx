import type { Safety } from '@config/safety';
import { SAFETY_TEXT } from '@config/ui_text';
import { cn } from '@/lib/cn';
import { Icon } from './icons';

// Full class names so Tailwind can see them.
const TONES: Record<Safety, string> = {
  safe: 'bg-safe-soft text-safe',
  review: 'bg-review-soft text-review',
  protected: 'bg-protected-soft text-protected',
};

/** Safe / Review / Protected chip. Colour is never the only signal: each has its own icon + word. */
export function SafetyBadge({ safety, className }: { safety: Safety; className?: string }) {
  const text = SAFETY_TEXT[safety];
  return (
    <span
      title={text.description}
      className={cn(
        'inline-flex items-center gap-1 rounded-chip px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        TONES[safety],
        className,
      )}
    >
      <Icon name={safety} size="sm" />
      {text.label}
    </span>
  );
}
