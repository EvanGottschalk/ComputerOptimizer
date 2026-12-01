'use client';

import { useCallback, useMemo, useState } from 'react';
import { API_ROUTES } from '@config/app_config';
import { SPEEDUP_POLL } from '@config/speedup_config';
import { SPEEDUP_UI } from '@config/ui_config';
import { SECTION_TEXT, SPEEDUP_TEXT } from '@config/ui_text';
import { usePolling } from '@/hooks/usePolling';
import { api, ApiError } from '@/lib/apiClient';
import { formatBytes } from '@/lib/format';
import type { ProcessView } from '@/lib/speedupTypes';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, dataTableColumns, type DataTableColumn } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';

const text = SPEEDUP_TEXT.processes;
const helper = dataTableColumns<ProcessView>();
const getRowId = (row: ProcessView) => String(row.pid);

export function ProcessesView() {
  const toast = useToast();
  const load = useCallback(() => api.get<{ processes: ProcessView[] }>(API_ROUTES.processes), []);
  const polled = usePolling(load, SPEEDUP_POLL.processesMs);
  const [ending, setEnding] = useState<ProcessView | null>(null);

  const columns = useMemo(
    () =>
      [
        helper.accessor('name', {
          header: text.columns.name,
          cell: (info) => <span className="truncate">{info.getValue()}</span>,
        }),
        helper.accessor('pid', {
          header: text.columns.pid,
          cell: (info) => <span className="text-muted tabular-nums">{info.getValue()}</span>,
        }),
        helper.accessor('cpuPercent', {
          header: text.columns.cpu,
          cell: (info) => {
            const v = info.getValue();
            return (
              <span className="tabular-nums">
                {v === null ? text.measuring : `${v.toFixed(1)}%`}
              </span>
            );
          },
          enableGlobalFilter: false,
        }),
        helper.accessor('memoryBytes', {
          header: text.columns.memory,
          cell: (info) => <span className="tabular-nums">{formatBytes(info.getValue())}</span>,
          enableGlobalFilter: false,
        }),
        helper.display({
          id: 'action',
          header: text.columns.action,
          cell: ({ row }) =>
            row.original.canEnd ? (
              <Button size="sm" variant="ghost" onClick={() => setEnding(row.original)}>
                {text.end}
                {/* Read as "End task Notepad": the visible words come first. */}
                <span className="sr-only"> {row.original.name}</span>
              </Button>
            ) : null,
        }),
      ] as DataTableColumn<ProcessView>[],
    [],
  );

  async function confirmEnd() {
    const p = ending;
    setEnding(null);
    if (!p) return;
    try {
      await api.post(API_ROUTES.processEnd(p.pid), { name: p.name });
      toast({ tone: 'success', message: text.ended(p.name) });
    } catch (error) {
      toast({ tone: 'error', message: error instanceof ApiError ? error.message : String(error) });
    }
    void polled.refresh();
  }

  if (polled.failed && !polled.data) {
    const copy = SECTION_TEXT.speedUp.tabs.processes;
    return <EmptyState icon="speedUp" title={copy.emptyTitle} body={copy.emptyBody} />;
  }
  if (!polled.data) return null;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">{text.note}</p>
      <DataTable
        label={text.tableLabel}
        data={polled.data.processes}
        columns={columns}
        getRowId={getRowId}
        gridTemplate={SPEEDUP_UI.processesGrid}
        height={SPEEDUP_UI.tableHeight}
      />
      <ConfirmDialog
        open={ending !== null}
        title={ending ? text.confirmTitle(ending.name) : ''}
        body={text.confirmBody}
        confirmLabel={text.end}
        tone="danger"
        onConfirm={confirmEnd}
        onCancel={() => setEnding(null)}
      />
    </div>
  );
}
