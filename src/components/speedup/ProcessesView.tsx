'use client';

import { useCallback, useMemo, useState } from 'react';
import { API_ROUTES } from '@config/app_config';
import { SPEEDUP_POLL } from '@config/speedup_config';
import { SPEEDUP_UI } from '@config/ui_config';
import { SECTION_TEXT, SPEEDUP_TEXT } from '@config/ui_text';
import { usePolling } from '@/hooks/usePolling';
import { api, ApiError } from '@/lib/apiClient';
import { cn } from '@/lib/cn';
import { formatBytes } from '@/lib/format';
import { groupProcesses, type ProcessGroup } from '@/lib/processGroups';
import type { ProcessView } from '@/lib/speedupTypes';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, dataTableColumns, type DataTableColumn } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/icons';
import { useToast } from '@/components/ui/Toast';

const text = SPEEDUP_TEXT.processes;

/**
 * One line of the table: a program (all its processes summed, expandable when there are
 * several), or one of its processes.
 */
interface ProcessRow {
  id: string;
  name: string;
  /** Null on a grouped line of several processes. */
  pid: number | null;
  /** The processes this line ends. */
  pids: number[];
  cpuPercent: number | null;
  memoryBytes: number;
  canEnd: boolean;
  subRows?: ProcessRow[];
}

const processRow = (p: ProcessView): ProcessRow => ({
  id: `pid:${p.pid}`,
  name: p.name,
  pid: p.pid,
  pids: [p.pid],
  cpuPercent: p.cpuPercent,
  memoryBytes: p.memoryBytes,
  canEnd: p.canEnd,
});

function groupRow(g: ProcessGroup): ProcessRow {
  if (g.processes.length === 1) return processRow(g.processes[0]!);
  return {
    id: `program:${g.key}`,
    name: g.name,
    pid: null,
    pids: g.processes.map((p) => p.pid),
    cpuPercent: g.cpuPercent,
    memoryBytes: g.memoryBytes,
    canEnd: g.canEnd,
    subRows: g.processes.map(processRow),
  };
}

const helper = dataTableColumns<ProcessRow>();
const getRowId = (row: ProcessRow) => row.id;
const getSubRows = (row: ProcessRow) => row.subRows;

export function ProcessesView() {
  const toast = useToast();
  const load = useCallback(() => api.get<{ processes: ProcessView[] }>(API_ROUTES.processes), []);
  const polled = usePolling(load, SPEEDUP_POLL.processesMs);
  const [ending, setEnding] = useState<ProcessRow | null>(null);

  const rows = useMemo(
    () => (polled.data ? groupProcesses(polled.data.processes).map(groupRow) : []),
    [polled.data],
  );

  const columns = useMemo(
    () =>
      [
        helper.accessor('name', {
          header: text.columns.name,
          cell: ({ row, getValue }) => {
            const name = getValue();
            const open = row.getIsExpanded();
            return (
              <span className={cn('flex min-w-0 items-center gap-1', row.depth > 0 && 'pl-7')}>
                {row.getCanExpand() ? (
                  <button
                    type="button"
                    onClick={row.getToggleExpandedHandler()}
                    aria-expanded={open}
                    aria-label={open ? text.collapse(name) : text.expand(name)}
                    className="-ml-1 inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-control text-muted hover:bg-panel-hover hover:text-ink"
                  >
                    <Icon
                      name="chevron"
                      size="sm"
                      className={cn(
                        'transition-transform duration-[var(--co-duration-fast)]',
                        open && 'rotate-90',
                      )}
                    />
                  </button>
                ) : (
                  row.depth === 0 && <span aria-hidden className="size-6 shrink-0" />
                )}
                <span className="truncate">{name}</span>
              </span>
            );
          },
        }),
        helper.accessor('pid', {
          header: text.columns.pid,
          cell: ({ row, getValue }) => (
            <span className="text-muted tabular-nums">
              {getValue() ?? text.count(row.original.pids.length)}
            </span>
          ),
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
                <span className="sr-only">
                  {' '}
                  {text.endTarget(row.original.name, row.original.pids.length)}
                </span>
              </Button>
            ) : null,
        }),
      ] as DataTableColumn<ProcessRow>[],
    [],
  );

  async function confirmEnd() {
    const p = ending;
    setEnding(null);
    if (!p) return;
    try {
      if (p.pid !== null) {
        await api.post(API_ROUTES.processEnd(p.pid), { name: p.name });
        toast({ tone: 'success', message: text.ended(p.name) });
      } else {
        const res = await api.post<{ counts: { ended: number } }>(API_ROUTES.processEndGroup, {
          name: p.name,
          pids: p.pids,
        });
        toast({
          tone: 'success',
          message: text.endedSome(p.name, res.counts.ended, p.pids.length),
        });
      }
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
        data={rows}
        columns={columns}
        getRowId={getRowId}
        getSubRows={getSubRows}
        gridTemplate={SPEEDUP_UI.processesGrid}
        height={SPEEDUP_UI.tableHeight}
      />
      <ConfirmDialog
        open={ending !== null}
        title={
          !ending
            ? ''
            : ending.pid === null
              ? text.confirmGroupTitle(ending.name, ending.pids.length)
              : text.confirmTitle(ending.name)
        }
        body={text.confirmBody}
        confirmLabel={text.end}
        tone="danger"
        onConfirm={confirmEnd}
        onCancel={() => setEnding(null)}
      />
    </div>
  );
}
