'use client';

/** Settings › Activity: everything the app changed, newest first, with Undo where possible. */
import { useCallback, useEffect, useState } from 'react';
import { API_ROUTES } from '@config/app_config';
import { SECTION_TEXT, SETTINGS_TEXT, GUARD_REASON_TEXT, CLEANUP_TEXT } from '@config/ui_text';
import { SETTINGS_UI } from '@config/ui_config';
import { api, ApiError } from '@/lib/apiClient';
import { formatBytes, formatCount } from '@/lib/format';
import type { ActivityEntryView, ActivityPageView } from '@/lib/settingsTypes';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/icons';
import { useToast } from '@/components/ui/Toast';

const t = SETTINGS_TEXT.activity;

function describe(e: ActivityEntryView): string {
  switch (e.action) {
    case 'recycle':
      return t.actions.recycle(formatCount(Number(e.target)));
    case 'startup-toggle':
      return t.actions['startup-toggle'](e.target, e.detail);
    case 'power-plan':
      return t.actions['power-plan'](e.target, e.detail);
    case 'process-end':
      return t.actions['process-end'](e.target);
    case 'settings-reset':
      return t.actions['settings-reset']();
  }
}

const itemReason = (outcome: string, reason?: string) =>
  reason && reason in GUARD_REASON_TEXT
    ? GUARD_REASON_TEXT[reason as keyof typeof GUARD_REASON_TEXT]
    : (reason ??
      CLEANUP_TEXT.review.outcomes[outcome as keyof typeof CLEANUP_TEXT.review.outcomes] ??
      outcome);

function fetchPage(before?: string) {
  const params = new URLSearchParams({ limit: String(SETTINGS_UI.activityPageSize) });
  if (before) params.set('before', before);
  return api.get<ActivityPageView>(`${API_ROUTES.activity}?${params}`);
}

export function ActivityView() {
  const toast = useToast();
  const [entries, setEntries] = useState<ActivityEntryView[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async (before?: string) => {
    const page = await fetchPage(before);
    setEntries((prev) => (before && prev ? [...prev, ...page.entries] : page.entries));
    setNext(page.nextBefore);
  }, []);

  useEffect(() => {
    fetchPage()
      .then((page) => {
        setEntries(page.entries);
        setNext(page.nextBefore);
      })
      .catch(() => setFailed(true));
  }, []);

  const undo = async (e: ActivityEntryView) => {
    try {
      await api.post(API_ROUTES.activityUndo(e.id));
      toast({ tone: 'success', message: SETTINGS_TEXT.saved });
    } catch (error) {
      toast({ tone: 'error', message: error instanceof ApiError ? error.message : String(error) });
    }
    await load().catch(() => undefined);
  };

  if (failed && !entries) {
    const copy = SECTION_TEXT.settings.tabs.activity;
    return <EmptyState icon="info" title={copy.emptyTitle} body={copy.emptyBody} />;
  }
  if (!entries) return null;
  if (entries.length === 0) return <p className="text-sm text-muted">{t.empty}</p>;

  return (
    <div className="flex flex-col gap-4">
      <ol
        aria-label={t.tableLabel}
        className="flex flex-col divide-y divide-line rounded-panel border border-line bg-panel"
      >
        {entries.map((e) => {
          const when = new Date(e.ts).toLocaleString(undefined, SETTINGS_UI.activityTimeFormat);
          const shown = open === e.id;
          return (
            <li key={e.id} className="px-5 py-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <time dateTime={e.ts} className="w-36 shrink-0 text-xs text-faint tabular-nums">
                  {when}
                </time>
                <span className="min-w-0 flex-1 text-sm text-ink">{describe(e)}</span>
                {e.bytes ? (
                  <span className="text-xs text-muted tabular-nums">
                    {t.freed(formatBytes(e.bytes))}
                  </span>
                ) : null}
                <span
                  className={
                    e.outcome === 'done'
                      ? 'text-xs text-safe'
                      : e.outcome === 'failed' || e.outcome === 'blocked'
                        ? 'text-xs text-danger'
                        : 'text-xs text-review'
                  }
                >
                  {t.outcomes[e.outcome]}
                </span>
                {e.undone && <span className="text-xs text-muted">{t.undone}</span>}
                {e.canUndo && (
                  <Button size="sm" icon="undo" onClick={() => void undo(e)}>
                    {t.undo}
                  </Button>
                )}
                {e.items && e.items.length > 0 && (
                  <Button size="sm" variant="ghost" onClick={() => setOpen(shown ? null : e.id)}>
                    {shown ? t.hideDetails : t.details}
                  </Button>
                )}
              </div>
              {shown && e.items && (
                <div className="mt-3">
                  <p className="flex items-center gap-1.5 text-xs text-muted">
                    <Icon name="info" size="sm" />
                    {t.recycleNote}
                  </p>
                  <ul className="mt-2 flex max-h-72 flex-col overflow-y-auto rounded-control border border-line">
                    {e.items.map((item, i) => (
                      <li
                        key={`${item.path}-${i}`}
                        className="flex items-center gap-3 border-b border-line px-3 py-1.5 last:border-b-0"
                      >
                        <span
                          className="min-w-0 flex-1 truncate font-mono text-xs text-muted"
                          title={item.path}
                        >
                          {item.path}
                        </span>
                        <span className="shrink-0 text-xs text-faint">
                          {itemReason(item.outcome, item.reason)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {next && (
        <Button
          variant="secondary"
          onClick={() => void load(next).catch(() => undefined)}
          className="self-start"
        >
          {t.more}
        </Button>
      )}
    </div>
  );
}
