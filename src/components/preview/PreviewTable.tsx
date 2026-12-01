'use client';

import { PREVIEW_ROWS, PREVIEW_TABLE_GRID, type PreviewRow } from '@config/ui_preview_samples';
import { PREVIEW_TEXT } from '@config/ui_text';
import { formatAge, formatBytes } from '@/lib/format';
import { DataTable, dataTableColumns, type DataTableColumn } from '@/components/ui/DataTable';
import { SafetyBadge } from '@/components/ui/SafetyBadge';

const helper = dataTableColumns<PreviewRow>();
const cols = PREVIEW_TEXT.columns;

const columns = [
  helper.accessor('name', { header: cols.name }),
  helper.accessor('location', {
    header: cols.location,
    cell: (info) => (
      <span className="font-mono text-xs text-muted" title={info.getValue()}>
        {info.getValue()}
      </span>
    ),
  }),
  helper.accessor('bytes', {
    header: cols.size,
    cell: (info) => formatBytes(info.getValue()),
    enableGlobalFilter: false,
  }),
  helper.accessor('ageDays', {
    header: cols.modified,
    cell: (info) => <span className="text-muted">{formatAge(info.getValue())}</span>,
    enableGlobalFilter: false,
  }),
  helper.accessor('safety', {
    header: cols.safety,
    cell: (info) => <SafetyBadge safety={info.getValue()} />,
  }),
] as DataTableColumn<PreviewRow>[];

const getRowId = (row: PreviewRow) => row.id;

export function PreviewTable() {
  return (
    <DataTable
      label={PREVIEW_TEXT.sections.table}
      data={PREVIEW_ROWS}
      columns={columns}
      getRowId={getRowId}
      gridTemplate={PREVIEW_TABLE_GRID}
      selectable
      initialSorting={[{ id: 'bytes', desc: true }]}
    />
  );
}
