/**
 * The in-memory picture of a scan: one node per folder (files are summarized, not stored,
 * except the biggest ones). Folder nodes are created parents-first, so walking the flat
 * `nodes` list backwards visits every child before its parent.
 */
import path from 'node:path';

const win = path.win32;

/** Why a folder's contents weren't read. */
export type SkipReason = 'system' | 'excluded' | 'denied';

export interface FileEntry {
  name: string;
  dir: DirNode;
  bytes: number;
  mtimeMs: number;
  /** Latest of modified / last-opened: when the file was last used. */
  usedMs: number;
}

export interface DirNode {
  id: number;
  /** Folder name; for a scan root, its full path. */
  name: string;
  parent: DirNode | null;
  children: DirNode[];
  /** Bytes / files directly inside this folder. */
  ownBytes: number;
  ownFiles: number;
  /** Totals for the whole subtree (filled in by `aggregate`). */
  bytes: number;
  files: number;
  /** Newest modification time of any file in the subtree (0 = none). */
  newestMs: number;
  /** The largest files directly inside, biggest first. */
  topFiles: FileEntry[];
  /** Every file directly inside: kept only for cleanup containers. */
  allFiles: FileEntry[] | null;
  skipped: SkipReason | null;
}

export function newNode(id: number, name: string, parent: DirNode | null): DirNode {
  return {
    id,
    name,
    parent,
    children: [],
    ownBytes: 0,
    ownFiles: 0,
    bytes: 0,
    files: 0,
    newestMs: 0,
    topFiles: [],
    allFiles: null,
    skipped: null,
  };
}

export function nodePath(node: DirNode): string {
  const parts: string[] = [];
  for (let n: DirNode | null = node; n; n = n.parent) parts.push(n.name);
  return win.join(...parts.reverse());
}

export function filePath(file: FileEntry): string {
  return win.join(nodePath(file.dir), file.name);
}

/** Keeps the `limit` biggest files, biggest first (cheap for small limits). */
export function addTopFile(list: FileEntry[], file: FileEntry, limit: number): void {
  if (list.length >= limit && file.bytes <= list[list.length - 1]!.bytes) return;
  let i = list.length;
  while (i > 0 && list[i - 1]!.bytes < file.bytes) i--;
  list.splice(i, 0, file);
  if (list.length > limit) list.pop();
}

/** Fills in subtree totals. `nodes` must be in creation order (parents before children). */
export function aggregate(nodes: DirNode[]): void {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i]!;
    node.bytes += node.ownBytes;
    node.files += node.ownFiles;
    node.children.sort((a, b) => b.bytes - a.bytes);
    if (node.parent) {
      node.parent.bytes += node.bytes;
      node.parent.files += node.files;
      node.parent.newestMs = Math.max(node.parent.newestMs, node.newestMs);
    }
  }
}

/** Takes `bytes` / `files` off a folder and all folders above it (after a cleanup). */
export function subtract(node: DirNode, bytes: number, files: number): void {
  for (let n: DirNode | null = node; n; n = n.parent) {
    n.bytes = Math.max(0, n.bytes - bytes);
    n.files = Math.max(0, n.files - files);
  }
}

/**
 * A bounded min-heap that keeps the N biggest files seen. `sorted()` returns them biggest
 * first.
 */
export class LargestFiles {
  private heap: FileEntry[] = [];
  constructor(
    private readonly limit: number,
    private readonly minBytes: number,
  ) {}

  add(file: FileEntry): void {
    if (file.bytes < this.minBytes) return;
    const h = this.heap;
    if (h.length < this.limit) {
      h.push(file);
      this.up(h.length - 1);
    } else if (file.bytes > h[0]!.bytes) {
      h[0] = file;
      this.down(0);
    }
  }

  sorted(): FileEntry[] {
    return [...this.heap].sort((a, b) => b.bytes - a.bytes);
  }

  private up(i: number): void {
    const h = this.heap;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (h[p]!.bytes <= h[i]!.bytes) break;
      [h[p], h[i]] = [h[i]!, h[p]!];
      i = p;
    }
  }

  private down(i: number): void {
    const h = this.heap;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let m = i;
      if (l < h.length && h[l]!.bytes < h[m]!.bytes) m = l;
      if (r < h.length && h[r]!.bytes < h[m]!.bytes) m = r;
      if (m === i) return;
      [h[m], h[i]] = [h[i]!, h[m]!];
      i = m;
    }
  }
}
