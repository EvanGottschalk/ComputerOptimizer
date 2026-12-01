'use client';

import Link from 'next/link';
import { useCallback, type ReactNode } from 'react';
import { API_ROUTES } from '@config/app_config';
import { SPEEDUP_POLL } from '@config/speedup_config';
import { CLEANUP_UI, SECTIONS, SPEEDUP_UI, TAB_QUERY_KEY } from '@config/ui_config';
import { SECTION_TEXT, SPEEDUP_TEXT } from '@config/ui_text';
import { usePolling } from '@/hooks/usePolling';
import { api } from '@/lib/apiClient';
import { cn } from '@/lib/cn';
import { formatBytes, toPercent } from '@/lib/format';
import type {
  ChangeResultView,
  PowerPlanView,
  QuickWinView,
  SnapshotView,
} from '@/lib/speedupTypes';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon, type IconName } from '@/components/ui/icons';
import { StatCard } from '@/components/ui/StatCard';
import { useUndoableChange } from './useUndoableChange';

const text = SPEEDUP_TEXT;
const HOUR = 3600;
const DAY = 24 * HOUR;

const speedUpTab = (tab: string) => `${SECTIONS.speedUp.href}?${TAB_QUERY_KEY}=${tab}`;
const REVIEW_SAFE_HREF = `${SECTIONS.cleanUp.href}?${CLEANUP_UI.reviewQueryKey}=${CLEANUP_UI.reviewSafeValue}`;

export function SpeedUpOverview() {
  const loadSnapshot = useCallback(() => api.get<SnapshotView>(API_ROUTES.snapshot), []);
  const loadWins = useCallback(
    () => api.get<{ wins: QuickWinView[] }>(API_ROUTES.recommendations),
    [],
  );
  const loadPlans = useCallback(() => api.get<{ plans: PowerPlanView[] }>(API_ROUTES.power), []);
  const snap = usePolling(loadSnapshot, SPEEDUP_POLL.snapshotMs);
  const wins = usePolling(loadWins, SPEEDUP_POLL.recommendationsMs);
  const plans = usePolling(loadPlans, SPEEDUP_POLL.recommendationsMs);
  const change = useUndoableChange();

  const refreshAll = useCallback(() => {
    void plans.refresh();
    void wins.refresh();
  }, [plans, wins]);

  const switchPlan = (plan: { guid: string; name: string }) =>
    change(
      () => api.post<ChangeResultView>(API_ROUTES.power, { guid: plan.guid }),
      text.power.switched(plan.name),
      refreshAll,
    );

  if (snap.failed && !snap.data) {
    const copy = SECTION_TEXT.speedUp.tabs.overview;
    return <EmptyState icon="speedUp" title={copy.emptyTitle} body={copy.emptyBody} />;
  }

  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby="now-title">
        <h2 id="now-title" className="type-heading text-base text-ink">
          {text.snapshot.title}
        </h2>
        {snap.data && <Readings s={snap.data} />}
      </section>

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section aria-labelledby="wins-title">
          <h2 id="wins-title" className="type-heading text-base text-ink">
            {text.quickWins.title}
          </h2>
          {wins.data && <QuickWins wins={wins.data.wins} onSwitchPlan={switchPlan} />}
        </section>

        <section aria-labelledby="power-title">
          <h2 id="power-title" className="type-heading text-base text-ink">
            {text.power.title}
          </h2>
          <p className="mt-1 text-sm text-muted">{text.power.description}</p>
          <ul className="mt-4 flex flex-col gap-2">
            {(plans.data?.plans ?? []).map((p) => (
              <li
                key={p.guid}
                className={cn(
                  'flex items-center justify-between gap-3 rounded-control border px-4 py-3',
                  p.active ? 'border-accent/60 bg-accent-soft' : 'border-line bg-panel',
                )}
              >
                <span className="text-sm text-ink">{p.name}</span>
                {p.active ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-accent">
                    <Icon name="check" size="sm" />
                    {text.power.active}
                  </span>
                ) : (
                  <Button size="sm" onClick={() => switchPlan(p)}>
                    {text.power.use}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Readings({ s }: { s: SnapshotView }) {
  const memFraction = s.memoryTotal > 0 ? s.memoryUsed / s.memoryTotal : 0;
  const days = Math.floor(s.uptimeSeconds / DAY);
  const hours = Math.floor((s.uptimeSeconds % DAY) / HOUR);
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-live="off">
      <StatCard
        label={text.snapshot.cpu}
        value={`${toPercent(s.cpu)}%`}
        hint={text.snapshot.cpuHint(s.cpuCores)}
      />
      <StatCard
        label={text.snapshot.memory}
        value={`${toPercent(memFraction)}%`}
        hint={text.snapshot.memoryHint(formatBytes(s.memoryUsed), formatBytes(s.memoryTotal))}
      />
      {s.systemDrive && (
        <StatCard
          label={text.snapshot.disk}
          value={formatBytes(s.systemDrive.freeBytes)}
          hint={text.snapshot.diskHint(s.systemDrive.mount, formatBytes(s.systemDrive.totalBytes))}
        />
      )}
      <StatCard
        label={text.snapshot.uptime}
        value={text.snapshot.uptimeValue(days, hours)}
        hint={text.snapshot.uptimeHint}
      />
    </div>
  );
}

function QuickWins({
  wins,
  onSwitchPlan,
}: {
  wins: QuickWinView[];
  onSwitchPlan: (plan: { guid: string; name: string }) => void;
}) {
  if (wins.length === 0) {
    return (
      <p className="mt-4 flex items-center gap-2 rounded-panel border border-line bg-panel px-5 py-4 text-sm text-muted">
        <Icon name="safe" className="text-safe" />
        {text.quickWins.none}
      </p>
    );
  }
  const q = text.quickWins;
  const linkClass =
    'inline-flex h-8 items-center gap-1.5 rounded-control border border-line-strong bg-panel px-3 text-sm font-medium text-ink hover:bg-panel-hover';

  return (
    <ul className="mt-4 flex flex-col gap-3">
      {wins.map((w) => {
        const v = w.values;
        let title = '';
        let body = '';
        let action: ReactNode = null;
        switch (w.id) {
          case 'restart':
            title = q.restart.title(Number(v.days));
            body = q.restart.body;
            break;
          case 'lowDisk':
            title = q.lowDisk.title(formatBytes(Number(v.free)));
            body = q.lowDisk.body;
            action = (
              <Link href={SECTIONS.cleanUp.href} className={linkClass}>
                {q.lowDisk.action}
              </Link>
            );
            break;
          case 'safeCleanup':
            title = q.safeCleanup.title(formatBytes(Number(v.bytes)));
            body = q.safeCleanup.body;
            action = (
              <Link href={REVIEW_SAFE_HREF} className={linkClass}>
                {q.safeCleanup.action}
              </Link>
            );
            break;
          case 'startupApps':
            title = q.startupApps.title(Number(v.count));
            body = q.startupApps.body;
            action = (
              <Link href={speedUpTab('startup')} className={linkClass}>
                {q.startupApps.action}
              </Link>
            );
            break;
          case 'heavyProcess':
            title = q.heavyProcess.title(String(v.name));
            body = q.heavyProcess.body;
            action = (
              <Link href={speedUpTab('processes')} className={linkClass}>
                {q.heavyProcess.action}
              </Link>
            );
            break;
          case 'powerSaver':
            title = q.powerSaver.title;
            body = q.powerSaver.body(String(v.name));
            action = (
              <Button
                size="sm"
                onClick={() => onSwitchPlan({ guid: String(v.guid), name: String(v.name) })}
              >
                {q.powerSaver.action(String(v.name))}
              </Button>
            );
            break;
        }
        return (
          <li
            key={w.id}
            className="flex flex-col gap-3 rounded-panel border border-line bg-panel px-5 py-4 sm:flex-row sm:items-center"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-control bg-review-soft text-review">
              <Icon name={SPEEDUP_UI.quickWinIcons[w.id] as IconName} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-ink">{title}</span>
              <span className="mt-0.5 block text-sm text-pretty text-muted">{body}</span>
            </span>
            {action}
          </li>
        );
      })}
    </ul>
  );
}
