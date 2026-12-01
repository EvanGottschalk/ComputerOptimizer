'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { API_ROUTES } from '@config/app_config';
import { FILE_TYPE_GROUPS, SCAN, type FileTypeGroup } from '@config/cleanup_config';
import { SAFETY_LEVELS, type Safety } from '@config/safety';
import { CLEANUP_UI, SECTIONS, TAB_QUERY_KEY } from '@config/ui_config';
import { CLEANUP_TEXT, SAFETY_TEXT } from '@config/ui_text';
import { api } from '@/lib/apiClient';
import { daysSince, formatAge, formatBytes, formatCount } from '@/lib/format';
import type { CleanupItemView, LargeFileView, ScanSummaryView } from '@/lib/scanTypes';
import { Button } from '@/components/ui/Button';
import { DataTable, dataTableColumns, type DataTableColumn } from '@/components/ui/DataTable';
import { Icon } from '@/components/ui/icons';
import { SafetyBadge } from '@/components/ui/SafetyBadge';
import { useCleanUp } from './CleanUpContext';
import { ScanGate } from './ScanGate';

const text = CLEANUP_TEXT.largeFiles;
const GROUPS = [...(Object.keys(FILE_TYPE_GROUPS) as FileTypeGroup[]), 'other' as const];
const ALL = '';
const LARGE_FILES_HREF = `${SECTIONS.cleanUp.href}?${TAB_QUERY_KEY}=large-files`;

const helper = dataTableColumns<LargeFileView>();
const columns = [
  helper.accessor('name', {
    header: text.columns.name,
    cell: (info) => (
      <span className="flex min-w-0 items-center gap-2" title={info.row.original.path}>
        <Icon name="file" size="sm" className="shrink-0 text-faint" />
        <span className="truncate">{info.getValue()}</span>
      </span>
    ),
  }),
  helper.accessor('folder', {
    header: text.columns.folder,
    cell: (info) => (
      <span className="font-mono text-xs text-muted" title={info.getValue()}>
        {info.getValue()}
      </span>
    ),
  }),
  helper.accessor('group', {
    header: text.columns.type,
    cell: (info) => (
      <span className="text-muted">{text.groups[info.getValue() as FileTypeGroup]}</span>
    ),
    enableGlobalFilter: false,
  }),
  helper.accessor('bytes', {
    header: text.columns.size,
    cell: (info) => <span className="tabular-nums">{formatBytes(info.getValue())}</span>,
    enableGlobalFilter: false,
  }),
  helper.accessor('usedMs', {
    header: text.columns.used,
    cell: (info) => <span className="text-muted">{formatAge(daysSince(info.getValue()))}</span>,
    enableGlobalFilter: false,
  }),
  helper.accessor('safety', {
    header: text.columns.safety,
    cell: (info) => <SafetyBadge safety={info.getValue()} />,
    enableGlobalFilter: false,
  }),
] as DataTableColumn<LargeFileView>[];

const getRowId = (row: LargeFileView) => row.id;
const canSelect = (row: LargeFileView) => row.safety !== 'protected';

export function LargeFilesView({ location }: { location: string | null }) {
  return (
    <ScanGate tab="large-files">
      {(scan) => <LargeFiles scan={scan} location={location} />}
    </ScanGate>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-control border border-line-strong bg-panel px-2 text-sm text-ink"
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

function LargeFiles({ scan, location }: { scan: ScanSummaryView; location: string | null }) {
  const { version, openReview } = useCleanUp();
  const [files, setFiles] = useState<LargeFileView[] | null>(null);
  const [minBytes, setMinBytes] = useState('0');
  const [group, setGroup] = useState(ALL);
  const [age, setAge] = useState(ALL);
  const [safety, setSafety] = useState(ALL);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    api
      .get<{ files: LargeFileView[] }>(API_ROUTES.scanFiles(scan.id))
      .then((res) => !cancelled && setFiles(res.files))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [scan.id, version]);

  const shown = useMemo(() => {
    if (!files) return [];
    const loc = location?.toLowerCase() ?? null;
    const min = Number(minBytes);
    const cutoffDays = age === ALL ? null : Number(age);
    return files.filter(
      (f) =>
        f.bytes >= min &&
        (group === ALL || f.group === group) &&
        (safety === ALL || f.safety === safety) &&
        (cutoffDays === null || daysSince(f.usedMs) >= cutoffDays) &&
        (loc === null ||
          f.folder.toLowerCase() === loc ||
          f.folder.toLowerCase().startsWith(loc + '\\')),
    );
  }, [files, minBytes, group, age, safety, location]);

  const onSelectionChange = useCallback((ids: string[]) => setSelected(ids), []);
  if (!files) return null;

  const byId = new Map(files.map((f) => [f.id, f]));
  const chosen = selected.map((id) => byId.get(id)).filter((f): f is LargeFileView => !!f);
  const chosenBytes = chosen.reduce((s, f) => s + f.bytes, 0);

  const review = () => {
    const items: CleanupItemView[] = chosen.map((f) => ({
      id: f.id,
      path: f.path,
      name: f.name,
      kind: 'file',
      bytes: f.bytes,
      files: 1,
      usedMs: f.usedMs,
      category: 'largeFiles',
      safety: f.safety === 'safe' ? 'safe' : 'review',
    }));
    openReview({ title: CLEANUP_TEXT.review.titleSelection, items, preselect: 'all' });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <Select
          label={text.minSize}
          value={minBytes}
          onChange={setMinBytes}
          options={CLEANUP_UI.sizeOptions.map((b) => [
            String(b),
            b === 0 ? text.any : text.sizeAtLeast(formatBytes(b)),
          ])}
        />
        <Select
          label={text.type}
          value={group}
          onChange={setGroup}
          options={[[ALL, text.any], ...GROUPS.map((g): [string, string] => [g, text.groups[g]])]}
        />
        <Select
          label={text.age}
          value={age}
          onChange={setAge}
          options={[
            [ALL, text.any],
            ...CLEANUP_UI.ageOptionsDays.map((d): [string, string] => [
              String(d),
              text.unusedFor(d),
            ]),
          ]}
        />
        <Select
          label={text.safety}
          value={safety}
          onChange={setSafety}
          options={[
            [ALL, text.any],
            ...SAFETY_LEVELS.map((s: Safety): [string, string] => [s, SAFETY_TEXT[s].label]),
          ]}
        />
        {location && (
          <div className="flex flex-col gap-1 text-xs text-muted">
            {text.location}
            <span className="flex h-9 items-center gap-2 rounded-control border border-accent/50 bg-accent-soft px-3 text-sm text-ink">
              <span className="max-w-sm truncate font-mono text-xs" title={location}>
                {location}
              </span>
              <Link
                href={LARGE_FILES_HREF}
                aria-label={text.clearLocation}
                title={text.clearLocation}
                className="text-muted hover:text-ink"
              >
                <Icon name="close" size="sm" />
              </Link>
            </span>
          </div>
        )}
      </div>

      <DataTable
        key={version}
        label={text.tableLabel}
        data={shown}
        columns={columns}
        getRowId={getRowId}
        gridTemplate={CLEANUP_UI.largeFilesGrid}
        selectable
        canSelectRow={canSelect}
        height={CLEANUP_UI.largeFilesTableHeight}
        initialSorting={[{ id: 'bytes', desc: true }]}
        onSelectionChange={onSelectionChange}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-faint">
          {files.length >= SCAN.largestFilesCount
            ? text.listLimit(formatCount(files.length), formatBytes(SCAN.largestFilesMinBytes))
            : text.selectionHint}
        </p>
        <div className="flex items-center gap-3">
          {chosen.length > 0 && (
            <span className="text-sm text-muted tabular-nums">
              {CLEANUP_TEXT.review.selected(formatCount(chosen.length), formatBytes(chosenBytes))}
            </span>
          )}
          <Button variant="primary" disabled={chosen.length === 0} onClick={review}>
            {text.reviewSelected}
          </Button>
        </div>
      </div>
    </div>
  );
}
