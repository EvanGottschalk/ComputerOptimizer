'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  columnFilteringFeature,
  createColumnHelper,
  createExpandedRowModel,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowExpandingFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ExpandedState,
  type RowData,
  type RowSelectionState,
  type SortingState,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { DATA_TABLE } from '@config/ui_config';
import { COMPONENT_TEXT } from '@config/ui_text';
import { cn } from '@/lib/cn';
import { Icon } from './icons';

/** The table features every DataTable registers (TanStack Table v9 needs them explicitly). */
export const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  // `text` is what TanStack picks for string columns without digits (e.g. most app names).
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic, text: sortFn_text },
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: { includesString: filterFn_includesString },
  rowSelectionFeature,
  rowExpandingFeature,
  expandedRowModel: createExpandedRowModel(),
});

type Features = typeof dataTableFeatures;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- column value types vary per column.
export type DataTableColumn<T extends RowData> = ColumnDef<Features, T, any>;

/** Typed column helper for building DataTable columns. Call once at module scope. */
export const dataTableColumns = <T extends RowData>() => createColumnHelper<Features, T>();

const SELECT_COLUMN_ID = '__select';
const SELECT_COLUMN_WIDTH = '2.75rem';

export interface DataTableProps<T extends RowData> {
  data: T[];
  columns: DataTableColumn<T>[];
  getRowId: (row: T) => string;
  /** CSS grid-template-columns for the data columns (the selection column is prepended). */
  gridTemplate: string;
  /** Accessible name for the table. */
  label: string;
  searchable?: boolean;
  selectable?: boolean;
  /** Rows that can't be ticked (e.g. Protected files). Default: every row can be. */
  canSelectRow?: (row: T) => boolean;
  /** Scroll viewport height in px. */
  height?: number;
  initialSorting?: SortingState;
  onSelectionChange?: (selectedIds: string[]) => void;
  /**
   * Nested rows (e.g. a program's processes under its grouped line). Rows with sub-rows start
   * collapsed; columns expand them with `row.getToggleExpandedHandler()`. Sorting applies
   * within each level, and search keeps a parent when any of its rows match.
   */
  getSubRows?: (row: T) => T[] | undefined;
}

/**
 * Sortable, filterable, selectable, virtualized table. Only visible rows are rendered, so it
 * stays fast with hundreds of thousands of files. Markup uses ARIA grid roles on divs because
 * virtualized rows are absolutely positioned.
 */
export function DataTable<T extends RowData>({
  data,
  columns,
  getRowId,
  gridTemplate,
  label,
  searchable = true,
  selectable = false,
  canSelectRow,
  height = DATA_TABLE.defaultHeight,
  initialSorting = [],
  onSelectionChange,
  getSubRows,
}: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const [globalFilter, setGlobalFilter] = useState('');
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [expanded, setExpanded] = useState<ExpandedState>({});

  const allColumns = useMemo<DataTableColumn<T>[]>(() => {
    if (!selectable) return columns;
    const helper = createColumnHelper<Features, T>();
    const select = helper.display({
      id: SELECT_COLUMN_ID,
      enableSorting: false,
      header: ({ table }) => (
        <Checkbox
          label={COMPONENT_TEXT.table.selectAll}
          checked={table.getIsAllRowsSelected()}
          indeterminate={table.getIsSomeRowsSelected()}
          onChange={table.getToggleAllRowsSelectedHandler()}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          label={COMPONENT_TEXT.table.selectRow}
          checked={row.getIsSelected()}
          disabled={!row.getCanSelect()}
          onChange={row.getToggleSelectedHandler()}
        />
      ),
    });
    return [select as DataTableColumn<T>, ...columns];
  }, [columns, selectable]);

  const table = useTable({
    features: dataTableFeatures,
    columns: allColumns,
    data,
    getRowId,
    getSubRows,
    state: { sorting, globalFilter, rowSelection, expanded },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onRowSelectionChange: setRowSelection,
    onExpandedChange: setExpanded,
    // Live lists (e.g. Processes) get new data every few seconds: keep what's open, open.
    autoResetExpanded: false,
    filterFromLeafRows: Boolean(getSubRows),
    globalFilterFn: 'includesString',
    enableRowSelection:
      selectable && canSelectRow ? (row) => canSelectRow(row.original) : selectable,
  });

  useEffect(() => {
    onSelectionChange?.(Object.keys(rowSelection).filter((id) => rowSelection[id]));
  }, [rowSelection, onSelectionChange]);

  const rows = table.getRowModel().rows;
  const scrollRef = useRef<HTMLDivElement>(null);
  // React Compiler is not enabled in this project, so the compiler-compatibility warning for
  // TanStack Virtual does not apply. Revisit if `reactCompiler` is ever turned on.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => DATA_TABLE.rowHeight,
    getItemKey: (index) => rows[index]?.id ?? index,
    overscan: DATA_TABLE.overscan,
  });

  const template = selectable ? `${SELECT_COLUMN_WIDTH} ${gridTemplate}` : gridTemplate;
  const selectedCount = Object.values(rowSelection).filter(Boolean).length;

  return (
    <div className="overflow-hidden rounded-panel border border-line bg-panel">
      {(searchable || selectable) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          {searchable && (
            <label className="flex h-9 w-full max-w-xs items-center gap-2 rounded-control border border-line bg-background px-3 text-sm text-muted focus-within:border-accent">
              <Icon name="search" size="sm" />
              <span className="sr-only">{COMPONENT_TEXT.table.search}</span>
              <input
                type="search"
                value={globalFilter}
                onChange={(e) => setGlobalFilter(e.target.value)}
                placeholder={COMPONENT_TEXT.table.searchPlaceholder}
                className="min-w-0 flex-1 bg-transparent text-ink placeholder:text-faint focus:outline-none"
              />
            </label>
          )}
          <p className="text-xs text-muted" aria-live="polite">
            {selectable && selectedCount > 0
              ? COMPONENT_TEXT.table.selected(selectedCount)
              : COMPONENT_TEXT.table.rowCount(table.getFilteredRowModel().rows.length, data.length)}
          </p>
        </div>
      )}

      <div
        ref={scrollRef}
        role="grid"
        aria-label={label}
        aria-rowcount={rows.length + 1}
        className="relative overflow-auto"
        style={{ height }}
      >
        {/* Header */}
        {table.getHeaderGroups().map((group) => (
          <div
            key={group.id}
            role="row"
            aria-rowindex={1}
            className="sticky top-0 z-10 grid min-w-full border-b border-line bg-raised text-xs text-muted"
            style={{ gridTemplateColumns: template }}
          >
            {group.headers.map((header) => {
              const sorted = header.column.getCanSort() ? header.column.getIsSorted() : false;
              return (
                <div
                  key={header.id}
                  role="columnheader"
                  aria-sort={
                    sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined
                  }
                  className="flex items-center px-3 py-2.5"
                >
                  {header.isPlaceholder ? null : header.column.getCanSort() ? (
                    <button
                      type="button"
                      onClick={header.column.getToggleSortingHandler()}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-control font-medium hover:text-ink',
                        sorted && 'text-ink',
                      )}
                    >
                      <table.FlexRender header={header} />
                      <Icon
                        name={
                          sorted === 'asc' ? 'sortAsc' : sorted === 'desc' ? 'sortDesc' : 'sortNone'
                        }
                        size="sm"
                        className={sorted ? 'text-accent' : 'text-faint'}
                      />
                    </button>
                  ) : (
                    <table.FlexRender header={header} />
                  )}
                </div>
              );
            })}
          </div>
        ))}

        {/* Body */}
        {rows.length === 0 ? (
          <p className="px-4 py-10 text-sm text-muted">{COMPONENT_TEXT.table.noRows}</p>
        ) : (
          <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
            {virtualizer.getVirtualItems().map((item) => {
              const row = rows[item.index];
              if (!row) return null;
              return (
                <div
                  key={row.id}
                  role="row"
                  aria-rowindex={item.index + 2}
                  aria-selected={selectable ? row.getIsSelected() : undefined}
                  className={cn(
                    'absolute inset-x-0 grid items-center border-b border-line text-sm text-ink',
                    row.depth > 0 && 'bg-raised/50',
                    'hover:bg-panel-hover',
                    row.getIsSelected() && 'bg-accent-soft hover:bg-accent-soft',
                  )}
                  style={{
                    gridTemplateColumns: template,
                    height: DATA_TABLE.rowHeight,
                    transform: `translateY(${item.start}px)`,
                  }}
                >
                  {row.getAllCells().map((cell) => (
                    <div key={cell.id} role="gridcell" className="min-w-0 truncate px-3">
                      <table.FlexRender cell={cell} />
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function Checkbox({
  label,
  checked,
  indeterminate = false,
  disabled = false,
  onChange,
}: {
  label: string;
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  onChange: (event: unknown) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate && !checked;
  }, [indeterminate, checked]);
  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={label}
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      className="size-4 cursor-pointer accent-[var(--co-accent)] disabled:cursor-not-allowed disabled:opacity-30"
    />
  );
}
