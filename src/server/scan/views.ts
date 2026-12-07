// Converts scan state into the JSON the browser gets (no internal references).
import { SCAN } from '@config/cleanup_config';
import type {
  CategoryView,
  LargeFileView,
  ScanSummaryView,
  TreeEntryView,
  TreeView,
} from '@/lib/scanTypes';
import type { Settings } from '@/lib/settingsSchema';
import { nodePath, type DirNode } from './tree';
import { visibleCategories, visibleLargeFiles, type Scan, type ScanResult } from './scanManager';

const MIB = 1024 * 1024;
const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length &&
  [...a]
    .map((x) => x.toLowerCase())
    .sort()
    .join('\n') ===
    [...b]
      .map((x) => x.toLowerCase())
      .sort()
      .join('\n');

/** True when the scan settings it used no longer match the current ones. */
export function isStale(scan: Scan, current: Settings): boolean {
  const ctx = scan.context;
  return (
    ctx.settings.largeFileThresholdBytes !== current.scanning.largeFileThresholdMb * MIB ||
    ctx.settings.oldDownloadDays !== current.scanning.oldDownloadDays ||
    !sameList(ctx.excluded, current.scanning.excludedFolders) ||
    !sameList(ctx.guard.userProtected, current.safety.protectedFolders)
  );
}

export function summaryView(scan: Scan, stale = false): ScanSummaryView {
  const { files, folders, bytes, errors, currentPath } = scan.progress;
  return {
    stale,
    id: scan.id,
    roots: scan.roots,
    status: scan.status,
    paused: scan.paused,
    startedAt: scan.startedAt,
    finishedAt: scan.finishedAt,
    progress: { files, folders, bytes, errors, currentPath },
    error: scan.error,
    totalBytes: scan.result ? scan.result.top.bytes : bytes,
  };
}

export function categoriesView(result: ScanResult): CategoryView[] {
  return visibleCategories(result).map((c) => ({
    id: c.id,
    safety: c.safety,
    bytes: c.bytes,
    count: c.items.length,
    items: c.items.map((i) => ({
      id: i.id,
      path: i.path,
      name: i.name,
      kind: i.kind,
      bytes: i.bytes,
      files: i.files,
      usedMs: i.usedMs,
      category: i.category,
      safety: i.safety,
    })),
  }));
}

export function largeFilesView(result: ScanResult): LargeFileView[] {
  return visibleLargeFiles(result).map((r) => ({
    id: r.id,
    path: r.path,
    name: r.name,
    folder: r.folder,
    bytes: r.bytes,
    usedMs: r.usedMs,
    group: r.group,
    safety: r.safety,
  }));
}

/** One folder for Explore: subfolders and its biggest files, largest first. */
export function treeView(result: ScanResult, nodeId: number | null): TreeView | null {
  const node: DirNode | undefined =
    nodeId === null
      ? result.top.children.length === 1
        ? result.top.children[0]
        : result.top
      : result.nodes[nodeId];
  if (!node) return null;

  const crumbs: TreeView['crumbs'] = [];
  for (let n: DirNode | null = node; n && n !== result.top; n = n.parent) {
    crumbs.unshift({ nodeId: n.id, name: n.name });
  }

  const all: TreeEntryView[] = [
    ...node.children.map((c) => ({
      nodeId: c.id,
      name: c.name,
      kind: 'folder' as const,
      bytes: c.bytes,
      files: c.files,
      skipped: c.skipped,
    })),
    ...node.topFiles.map((f) => ({
      nodeId: null,
      name: f.name,
      kind: 'file' as const,
      bytes: f.bytes,
      files: 1,
      skipped: null,
    })),
  ].sort((a, b) => b.bytes - a.bytes);

  const shown = all.slice(0, SCAN.exploreMaxChildren);
  const shownBytes = shown.reduce((s, e) => s + e.bytes, 0);
  const shownFiles = shown.reduce((s, e) => s + e.files, 0);
  const restBytes = node.bytes - shownBytes;
  if (restBytes > 0) {
    shown.push({
      nodeId: null,
      name: '',
      kind: 'rest',
      bytes: restBytes,
      files: Math.max(0, node.files - shownFiles),
      skipped: null,
    });
  }

  return {
    nodeId: node.id,
    path: node === result.top ? '' : nodePath(node),
    bytes: node.bytes,
    files: node.files,
    crumbs,
    entries: shown,
  };
}
