'use client';

/**
 * Review & Clean: the one place anything gets moved. Lists the exact items, lets the user
 * untick any, confirms, moves them to the Recycle Bin, then shows what happened to each.
 */
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { API_ROUTES } from '@config/app_config';
import { CLEANUP_UI, SECTIONS, TAB_QUERY_KEY } from '@config/ui_config';
import { CLEANUP_TEXT, GUARD_REASON_TEXT } from '@config/ui_text';
import { api, ApiError } from '@/lib/apiClient';
import { cn } from '@/lib/cn';
import { daysSince, formatAge, formatBytes, formatCount } from '@/lib/format';
import type { CleanResultView, CleanupItemView, RecycleOutcomeView } from '@/lib/scanTypes';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { Icon } from '@/components/ui/icons';
import { SafetyBadge } from '@/components/ui/SafetyBadge';
import { useToast } from '@/components/ui/Toast';
import { useSettings } from '@/components/shell/SettingsProvider';
import type { ReviewRequest } from './CleanUpContext';

const text = CLEANUP_TEXT.review;
const ACTIVITY_HREF = `${SECTIONS.settings.href}?${TAB_QUERY_KEY}=activity`;
const OUTCOME_ORDER: RecycleOutcomeView[] = ['moved', 'in-use', 'blocked', 'missing', 'failed'];

function reasonText(outcome: RecycleOutcomeView, reason?: string): string {
  if (reason && reason in GUARD_REASON_TEXT) {
    return GUARD_REASON_TEXT[reason as keyof typeof GUARD_REASON_TEXT];
  }
  return reason ?? text.outcomes[outcome];
}

export function ReviewDrawer({
  request,
  scanId,
  onClose,
  onCleaned,
}: {
  request: ReviewRequest | null;
  scanId: string | null;
  onClose: () => void;
  onCleaned: () => void;
}) {
  const toast = useToast();
  const items = useMemo(() => request?.items ?? [], [request]);
  const [selected, setSelected] = useState<Set<string>>(
    () =>
      new Set(
        items.filter((i) => request?.preselect === 'all' || i.safety === 'safe').map((i) => i.id),
      ),
  );
  const [shown, setShown] = useState<number>(CLEANUP_UI.reviewListPage);
  const [confirming, setConfirming] = useState(false);
  const [moving, setMoving] = useState(false);
  const [result, setResult] = useState<CleanResultView | null>(null);

  const chosen = items.filter((i) => selected.has(i.id));
  const chosenBytes = chosen.reduce((s, i) => s + i.bytes, 0);
  const chosenReview = chosen.filter((i) => i.safety === 'review').length;
  const hasBrowserItems = items.some((i) => i.category === 'browserCache');
  const strict = useSettings().settings.safety.confirmStrictness === 'strict';

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  async function move() {
    if (!scanId) return;
    setConfirming(false);
    setMoving(true);
    try {
      const res = await api.post<CleanResultView>(API_ROUTES.scanClean(scanId), {
        itemIds: chosen.map((i) => i.id),
      });
      setResult(res);
      onCleaned();
      if (res.counts.moved > 0) {
        toast({
          tone: 'success',
          message: text.toast(formatCount(res.counts.moved), formatBytes(res.movedBytes)),
        });
      }
    } catch (error) {
      toast({ tone: 'error', message: error instanceof ApiError ? error.message : text.failed });
    } finally {
      setMoving(false);
    }
  }

  const open = request !== null;
  const title = result ? text.resultTitle : (request?.title ?? '');

  const footer = result ? (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Link
        href={ACTIVITY_HREF}
        onClick={onClose}
        className="inline-flex h-10 items-center rounded-control px-4 text-sm text-muted hover:bg-panel-hover hover:text-ink"
      >
        {text.seeActivity}
      </Link>
      <Button variant="primary" onClick={onClose}>
        {text.close}
      </Button>
    </div>
  ) : (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted" aria-live="polite">
        {text.selected(formatCount(chosen.length), formatBytes(chosenBytes))}
      </p>
      <Button
        variant="primary"
        icon="trash"
        disabled={chosen.length === 0 || moving || !scanId}
        onClick={() => setConfirming(true)}
      >
        {moving ? text.moving : text.move}
      </Button>
    </div>
  );

  return (
    <>
      <Drawer
        open={open}
        title={title}
        description={result ? undefined : text.description}
        onClose={onClose}
        footer={open ? footer : undefined}
      >
        {result ? (
          <ResultView result={result} />
        ) : (
          <div className="flex flex-col gap-4">
            {hasBrowserItems && (
              <p className="flex items-start gap-2 rounded-control bg-review-soft px-3 py-2 text-sm text-review">
                <Icon name="warning" size="sm" className="mt-0.5 shrink-0" />
                {text.browserHint}
              </p>
            )}
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSelected(new Set(items.map((i) => i.id)))}
              >
                {text.selectAll}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                {text.selectNone}
              </Button>
            </div>
            <ul className="flex flex-col divide-y divide-line rounded-panel border border-line">
              {items.slice(0, shown).map((item) => (
                <ReviewRow
                  key={item.id}
                  item={item}
                  checked={selected.has(item.id)}
                  onToggle={() => toggle(item.id)}
                />
              ))}
            </ul>
            {items.length > shown && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShown((n) => n + CLEANUP_UI.reviewListPage)}
              >
                {text.showMore(
                  formatCount(Math.min(CLEANUP_UI.reviewListPage, items.length - shown)),
                )}
              </Button>
            )}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={confirming}
        title={text.confirmTitle(formatCount(chosen.length))}
        tone={chosenReview > 0 ? 'danger' : 'primary'}
        body={
          <>
            <p>{text.confirmBody(formatBytes(chosenBytes))}</p>
            {chosenReview > 0 && (
              <p className="mt-2 text-review">{text.confirmReview(formatCount(chosenReview))}</p>
            )}
          </>
        }
        confirmLabel={text.move}
        // Settings › Safety › strict: your own files need a typed confirmation.
        typeToConfirm={strict && chosenReview > 0 ? text.confirmWord : undefined}
        onConfirm={move}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}

function ReviewRow({
  item,
  checked,
  onToggle,
}: {
  item: CleanupItemView;
  checked: boolean;
  onToggle: () => void;
}) {
  const meta =
    item.kind === 'folder'
      ? text.folderFiles(formatCount(item.files))
      : text.lastUsed(formatAge(daysSince(item.usedMs)));
  return (
    <li>
      <label
        className={cn(
          'flex cursor-pointer items-start gap-3 px-3 py-2.5 hover:bg-panel-hover',
          checked && 'bg-accent-soft/40',
        )}
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={onToggle}
          aria-label={text.selectItem(item.name)}
          className="mt-1 size-4 shrink-0 cursor-pointer accent-[var(--co-accent)]"
        />
        <Icon
          name={item.kind === 'folder' ? 'folder' : 'file'}
          size="sm"
          className="mt-1 shrink-0 text-faint"
        />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="truncate text-sm text-ink">{item.name}</span>
            <span className="shrink-0 text-sm text-muted tabular-nums">
              {formatBytes(item.bytes)}
            </span>
          </span>
          <span className="mt-0.5 block truncate font-mono text-xs text-faint" title={item.path}>
            {item.path}
          </span>
          <span className="mt-1.5 flex items-center justify-between gap-2">
            <span className="text-xs text-muted">{meta}</span>
            <SafetyBadge safety={item.safety} />
          </span>
        </span>
      </label>
    </li>
  );
}

function ResultView({ result }: { result: CleanResultView }) {
  const notMoved = result.results.filter((r) => r.outcome !== 'moved');
  return (
    <div className="flex flex-col gap-5">
      <p className="type-heading text-2xl text-ink">
        {result.counts.moved > 0
          ? text.resultFreed(formatBytes(result.movedBytes))
          : text.resultNone}
      </p>
      <dl className="grid grid-cols-2 gap-2">
        {OUTCOME_ORDER.filter((o) => result.counts[o] > 0).map((o) => (
          <div key={o} className="rounded-control border border-line px-3 py-2">
            <dt className="text-xs text-muted">{text.outcomes[o]}</dt>
            <dd className="type-heading mt-0.5 text-lg text-ink tabular-nums">
              {formatCount(result.counts[o])}
            </dd>
          </div>
        ))}
      </dl>
      {notMoved.length > 0 && (
        <section>
          <h3 className="text-sm font-medium text-ink">{text.notMovedTitle}</h3>
          <ul className="mt-2 flex flex-col divide-y divide-line rounded-panel border border-line">
            {notMoved.map((r) => (
              <li key={r.id} className="px-3 py-2">
                <p className="truncate font-mono text-xs text-muted" title={r.path}>
                  {r.path}
                </p>
                <p className="mt-0.5 text-xs text-review">{reasonText(r.outcome, r.reason)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
