'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { API_ROUTES } from '@config/app_config';
import { SPEEDUP_UI } from '@config/ui_config';
import { SECTION_TEXT, SPEEDUP_TEXT } from '@config/ui_text';
import { api } from '@/lib/apiClient';
import type { ChangeResultView, StartupItemView } from '@/lib/speedupTypes';
import { DataTable, dataTableColumns, type DataTableColumn } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/icons';
import { Switch } from '@/components/ui/Switch';
import { useUndoableChange } from './useUndoableChange';

const text = SPEEDUP_TEXT.startup;
const helper = dataTableColumns<StartupItemView>();
const getRowId = (row: StartupItemView) => row.id;

export function StartupView() {
  const [items, setItems] = useState<StartupItemView[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const change = useUndoableChange();

  const load = useCallback(() => {
    api
      .get<{ items: StartupItemView[] }>(API_ROUTES.startup)
      .then((res) => {
        setItems(res.items);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  const toggle = useCallback(
    async (item: StartupItemView, enabled: boolean) => {
      setBusy(item.id);
      await change(
        () => api.post<ChangeResultView>(API_ROUTES.startupToggle(item.id), { enabled }),
        enabled ? text.turnedOn(item.name) : text.turnedOff(item.name),
        load,
      );
      setBusy(null);
    },
    [change, load],
  );

  const columns = useMemo(
    () =>
      [
        helper.accessor('name', {
          header: text.columns.name,
          cell: (info) => (
            <span className="flex min-w-0 items-center gap-2" title={info.getValue()}>
              {info.row.original.scope === 'machine' && (
                <span title={text.adminOnly} aria-label={text.adminOnly} className="shrink-0">
                  <Icon name="protected" size="sm" className="text-protected" />
                </span>
              )}
              <span className="truncate">{info.getValue()}</span>
            </span>
          ),
        }),
        helper.accessor('publisher', {
          header: text.columns.publisher,
          cell: (info) => (
            <span className="text-muted">{info.getValue() || text.unknownPublisher}</span>
          ),
        }),
        helper.accessor('command', {
          header: text.columns.command,
          cell: (info) => (
            <span className="font-mono text-xs text-faint" title={info.getValue()}>
              {info.getValue()}
            </span>
          ),
        }),
        helper.accessor('source', {
          header: text.columns.where,
          cell: (info) => (
            <span className="text-muted">
              {text.sources[info.getValue() as StartupItemView['source']]}
            </span>
          ),
          enableGlobalFilter: false,
        }),
        helper.accessor('enabled', {
          header: text.columns.enabled,
          cell: (info) => {
            const item = info.row.original;
            return (
              <Switch
                checked={info.getValue()}
                label={text.toggle(item.name)}
                disabled={item.scope !== 'user' || busy === item.id}
                onChange={(next) => void toggle(item, next)}
              />
            );
          },
          enableGlobalFilter: false,
        }),
      ] as DataTableColumn<StartupItemView>[],
    [busy, toggle],
  );

  if (failed && !items) {
    const copy = SECTION_TEXT.speedUp.tabs.startup;
    return <EmptyState icon="speedUp" title={copy.emptyTitle} body={copy.emptyBody} />;
  }
  if (!items) return null;
  const on = items.filter((i) => i.enabled).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="type-heading text-lg text-ink">{text.summary(on, items.length)}</p>
        <p className="text-sm text-muted">{text.note}</p>
      </div>
      <DataTable
        label={text.tableLabel}
        data={items}
        columns={columns}
        getRowId={getRowId}
        gridTemplate={SPEEDUP_UI.startupGrid}
        height={SPEEDUP_UI.tableHeight}
        initialSorting={[{ id: 'name', desc: false }]}
      />
    </div>
  );
}
