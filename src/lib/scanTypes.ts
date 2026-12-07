// The JSON the scan and cleanup API returns. Shared by the server (src/server/scan/views.ts)
// and the Clean up screens.
import type { CategoryId, FileTypeGroup } from '@config/cleanup_config';
import type { Safety } from '@config/safety';

export type ScanStatus = 'running' | 'done' | 'cancelled' | 'failed';

export interface ScanProgressView {
  files: number;
  folders: number;
  bytes: number;
  errors: number;
  currentPath: string;
}

export interface ScanSummaryView {
  id: string;
  roots: string[];
  status: ScanStatus;
  /** A running scan the user paused (status stays 'running'). */
  paused: boolean;
  startedAt: number;
  finishedAt: number | null;
  progress: ScanProgressView;
  error: string | null;
  /** Size of everything scanned (after any cleanups). */
  totalBytes: number;
  /** Scan settings changed since this scan ran: its suggestions may be out of date. */
  stale: boolean;
}

export interface CleanupItemView {
  id: string;
  path: string;
  name: string;
  kind: 'file' | 'folder';
  bytes: number;
  files: number;
  usedMs: number;
  category: CategoryId;
  safety: 'safe' | 'review';
}

export interface CategoryView {
  id: CategoryId;
  safety: Safety;
  bytes: number;
  count: number;
  items: CleanupItemView[];
}

export interface SuggestionsView {
  scanId: string;
  categories: CategoryView[];
  recycleBin: { bytes: number; items: number } | null;
}

export interface LargeFileView {
  id: string;
  path: string;
  name: string;
  folder: string;
  bytes: number;
  usedMs: number;
  group: FileTypeGroup;
  safety: Safety;
}

export interface TreeEntryView {
  /** Folder node id (null for files and the grouped remainder). */
  nodeId: number | null;
  name: string;
  kind: 'folder' | 'file' | 'rest';
  bytes: number;
  files: number;
  skipped: 'system' | 'excluded' | 'denied' | null;
}

export interface TreeView {
  nodeId: number;
  path: string;
  bytes: number;
  files: number;
  /** From the scan root down to this folder. */
  crumbs: { nodeId: number; name: string }[];
  entries: TreeEntryView[];
}

export type RecycleOutcomeView = 'moved' | 'blocked' | 'missing' | 'in-use' | 'failed';

export interface CleanResultView {
  results: {
    id: string;
    path: string;
    bytes: number;
    outcome: RecycleOutcomeView;
    reason?: string;
  }[];
  movedBytes: number;
  counts: Record<RecycleOutcomeView, number>;
}
