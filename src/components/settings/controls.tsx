'use client';

/** Small building blocks for the Settings screens. */
import { useCallback, useId, useState, type ReactNode } from 'react';
import { SETTINGS_TEXT } from '@config/ui_text';
import { ApiError } from '@/lib/apiClient';
import { cn } from '@/lib/cn';
import type { SettingsPatch } from '@/lib/settingsSchema';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/icons';
import { useToast } from '@/components/ui/Toast';
import { useSettings } from '@/components/shell/SettingsProvider';

/** Saves a change and says so; shows the server's message if it was refused. */
export function useSave() {
  const { update } = useSettings();
  const toast = useToast();
  return useCallback(
    async (patch: SettingsPatch): Promise<boolean> => {
      try {
        await update(patch);
        toast({ tone: 'success', message: SETTINGS_TEXT.saved });
        return true;
      } catch (error) {
        toast({
          tone: 'error',
          message: error instanceof ApiError ? error.message : String(error),
        });
        return false;
      }
    },
    [update, toast],
  );
}

/** One setting: label and explanation on the left, the control on the right (stacked on phones). */
export function SettingRow({
  label,
  description,
  labelId,
  children,
}: {
  label: string;
  description?: string;
  labelId?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-line py-6 last:border-b-0 md:flex-row md:gap-10">
      <div className="md:w-72 md:shrink-0">
        <h3 id={labelId} className="text-sm font-medium text-ink">
          {label}
        </h3>
        {description && (
          <p className="mt-1 text-sm leading-relaxed text-pretty text-muted">{description}</p>
        )}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** A row of mutually exclusive choices (radio group). */
export function Choice<T extends string>({
  labelledBy,
  value,
  options,
  onChange,
}: {
  labelledBy: string;
  value: T;
  options: Record<T, string>;
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="flex flex-wrap gap-2">
      {(Object.keys(options) as T[]).map((key) => {
        const checked = key === value;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => !checked && onChange(key)}
            className={cn(
              'flex items-center gap-2 rounded-control border px-3 py-2 text-sm',
              checked
                ? 'border-accent bg-accent-soft text-ink'
                : 'border-line-strong bg-panel text-muted hover:bg-panel-hover hover:text-ink',
            )}
          >
            <span
              aria-hidden
              className={cn(
                'grid size-4 place-items-center rounded-chip border',
                checked ? 'border-accent' : 'border-line-strong',
              )}
            >
              {checked && <span className="size-2 rounded-chip bg-accent" />}
            </span>
            {options[key]}
          </button>
        );
      })}
    </div>
  );
}

/** A list of folders with Remove buttons and an Add field. Saving is done by `onSave`. */
export function FolderList({
  label,
  folders,
  emptyText,
  onSave,
}: {
  label: string;
  folders: string[];
  emptyText: string;
  onSave: (folders: string[]) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const inputId = useId();
  const t = SETTINGS_TEXT.folders;

  const save = async (next: string[]) => {
    setBusy(true);
    const ok = await onSave(next);
    setBusy(false);
    return ok;
  };

  const add = async () => {
    const value = draft.trim();
    if (!value) return;
    if (await save([...folders, value])) setDraft('');
  };

  return (
    <div className="flex flex-col gap-3">
      {folders.length === 0 ? (
        <p className="text-sm text-faint">{emptyText}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-control border border-line">
          {folders.map((folder) => (
            <li key={folder} className="flex items-center gap-3 px-3 py-2">
              <Icon name="folder" size="sm" className="shrink-0 text-faint" />
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-ink" title={folder}>
                {folder}
              </span>
              <Button
                size="sm"
                variant="ghost"
                icon="close"
                aria-label={t.remove(folder)}
                disabled={busy}
                onClick={() => void save(folders.filter((f) => f !== folder))}
                className="px-2"
              />
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          {t.addLabel(label)}
        </label>
        <input
          id={inputId}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t.placeholder}
          spellCheck={false}
          autoComplete="off"
          className="h-10 min-w-0 flex-1 rounded-control border border-line-strong bg-background px-3 font-mono text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
        />
        <Button type="submit" disabled={busy || draft.trim() === ''}>
          {t.add}
        </Button>
      </form>
    </div>
  );
}

/** A whole-number field that saves when you leave it (or press Enter). */
export function NumberField({
  labelledBy,
  value,
  unit,
  min,
  max,
  onSave,
}: {
  labelledBy: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  onSave: (value: number) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState(String(value));
  const commit = async () => {
    const n = Number(draft);
    if (draft.trim() === '' || !Number.isFinite(n) || n === value) {
      setDraft(String(value));
      return;
    }
    if (!(await onSave(Math.round(n)))) setDraft(String(value));
  };
  return (
    <label className="inline-flex items-center gap-2 text-sm text-muted">
      <input
        type="number"
        inputMode="numeric"
        aria-labelledby={labelledBy}
        min={min}
        max={max}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        className="h-10 w-32 rounded-control border border-line-strong bg-background px-3 text-ink tabular-nums focus:border-accent focus:outline-none"
      />
      {unit}
    </label>
  );
}
