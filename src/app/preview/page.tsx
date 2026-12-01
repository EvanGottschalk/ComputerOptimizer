import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SAFETY_LEVELS } from '@config/safety';
import { SECTIONS } from '@config/ui_config';
import {
  PREVIEW_GAUGE,
  PREVIEW_PROGRESS,
  PREVIEW_SIZE_BARS,
  PREVIEW_STATS,
} from '@config/ui_preview_samples';
import { PREVIEW_TEXT, SECTION_TEXT } from '@config/ui_text';
import { formatBytes } from '@/lib/format';
import { PageContainer } from '@/components/shell/PageContainer';
import { DriveGauge } from '@/components/shell/DriveGauge';
import { PreviewOverlays } from '@/components/preview/PreviewOverlays';
import { PreviewTable } from '@/components/preview/PreviewTable';
import { ThemeSwitch } from '@/components/preview/ThemeSwitch';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Panel } from '@/components/ui/Panel';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { SafetyBadge } from '@/components/ui/SafetyBadge';
import { SizeBar } from '@/components/ui/SizeBar';
import { StatCard } from '@/components/ui/StatCard';

export const metadata: Metadata = { title: PREVIEW_TEXT.title, robots: { index: false } };

const S = PREVIEW_TEXT.sections;

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-6">
      <h2 className="type-heading mb-4 text-base text-ink">{title}</h2>
      {children}
    </section>
  );
}

export default function PreviewPage() {
  const sizeMax = Math.max(...PREVIEW_SIZE_BARS.map((b) => b.bytes));
  const empty = SECTION_TEXT.cleanUp.tabs.overview;

  return (
    <PageContainer>
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="type-title text-ink">{PREVIEW_TEXT.title}</h1>
          <p className="mt-3 max-w-prose text-muted">{PREVIEW_TEXT.description}</p>
        </div>
        <ThemeSwitch />
      </header>

      <div className="mt-10 flex flex-col gap-10">
        <Block title={S.buttons}>
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" icon="check">
              {PREVIEW_TEXT.buttons.primary}
            </Button>
            <Button variant="secondary">{PREVIEW_TEXT.buttons.secondary}</Button>
            <Button variant="ghost" icon="folder">
              {PREVIEW_TEXT.buttons.ghost}
            </Button>
            <Button variant="danger">{PREVIEW_TEXT.buttons.danger}</Button>
            <Button variant="primary" icon="scan" disabled>
              {PREVIEW_TEXT.buttons.disabled}
            </Button>
          </div>
        </Block>

        <Block title={S.stats}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PREVIEW_STATS.map((s, i) => (
              <StatCard
                key={s.label}
                label={s.label}
                value={formatBytes(s.bytes)}
                hint={s.hint}
                badge={i < 2 ? <SafetyBadge safety={i === 0 ? 'safe' : 'review'} /> : undefined}
              />
            ))}
          </div>
        </Block>

        <Block title={S.safety}>
          <div className="flex flex-wrap gap-3">
            {SAFETY_LEVELS.map((level) => (
              <SafetyBadge key={level} safety={level} />
            ))}
          </div>
        </Block>

        <div className="grid gap-10 lg:grid-cols-2">
          <Block title={S.sizes}>
            <Panel>
              <div className="flex flex-col gap-4">
                {PREVIEW_SIZE_BARS.map((b) => (
                  <SizeBar key={b.label} label={b.label} bytes={b.bytes} max={sizeMax} />
                ))}
              </div>
            </Panel>
          </Block>

          <div className="grid gap-10 sm:grid-cols-2">
            <Block title={S.gauge}>
              <div className="flex flex-col gap-6">
                <DriveGauge usage={PREVIEW_GAUGE} tall />
                <DriveGauge usage={null} />
              </div>
            </Block>
            <Block title={S.progress}>
              <div className="flex items-center gap-4">
                {PREVIEW_PROGRESS.map((v) => (
                  <ProgressRing key={v} value={v} />
                ))}
              </div>
            </Block>
          </div>
        </div>

        <Block title={S.table}>
          <PreviewTable />
        </Block>

        <Block title={S.overlays}>
          <PreviewOverlays />
        </Block>

        <Block title={S.empty}>
          <EmptyState
            icon={SECTIONS.cleanUp.icon}
            title={empty.emptyTitle}
            body={empty.emptyBody}
          />
        </Block>
      </div>
    </PageContainer>
  );
}
