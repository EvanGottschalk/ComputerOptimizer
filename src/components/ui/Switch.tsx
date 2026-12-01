import { cn } from '@/lib/cn';

/** On/off switch (role="switch"). The label is for screen readers; show context nearby. */
export function Switch({
  checked,
  label,
  disabled = false,
  onChange,
}: {
  checked: boolean;
  label: string;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-10 shrink-0 items-center rounded-chip border transition-colors duration-[var(--co-duration-fast)]',
        checked ? 'border-accent bg-accent' : 'border-line-strong bg-line',
        'disabled:cursor-not-allowed disabled:opacity-45',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'inline-block size-4 rounded-chip transition-transform duration-[var(--co-duration-fast)]',
          checked ? 'translate-x-5 bg-accent-ink' : 'translate-x-1 bg-muted',
        )}
      />
    </button>
  );
}
