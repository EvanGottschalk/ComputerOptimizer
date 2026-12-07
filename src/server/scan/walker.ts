/**
 * Reads folder trees. READ-ONLY: it only lists folders and reads file sizes and dates.
 *
 * - Several folders are read at once (bounded), using async I/O, so the server stays
 *   responsive while it runs.
 * - Links (symlinks and junctions) are never followed: they could loop, or lead into
 *   system folders.
 * - Folders it may not read are noted and skipped, never fatal.
 * - It stops promptly when cancelled, and holds still while paused.
 */
import { lstat, opendir } from 'node:fs/promises';
import path from 'node:path';
import {
  LargestFiles,
  addTopFile,
  aggregate,
  newNode,
  type DirNode,
  type FileEntry,
  type SkipReason,
} from './tree';

const win = path.win32;

export interface WalkProgress {
  files: number;
  folders: number;
  bytes: number;
  errors: number;
  links: number;
  currentPath: string;
}

export interface WalkOptions {
  roots: string[];
  concurrency: number;
  statBatch: number;
  largestCount: number;
  largestMinBytes: number;
  topFilesPerFolder: number;
  /** Called with a lowercase path for every folder found; return a reason to not enter it. */
  skipFolder?: (lowerPath: string) => SkipReason | null;
  /** True for folders whose every file must be remembered (cleanup containers). */
  keepAllFiles?: (lowerPath: string) => boolean;
  /** Called for every file; used to collect category candidates (Downloads, Desktop…). */
  onFile?: (file: FileEntry, lowerPath: string) => void;
  onProgress?: (progress: WalkProgress) => void;
  signal?: AbortSignal;
  /**
   * While the scan is paused, returns a promise that settles on resume (or cancel); otherwise
   * null. Checked before each folder and between entries, so a pause takes hold promptly.
   */
  whilePaused?: () => Promise<void> | null;
}

export interface WalkResult {
  /** A virtual node whose children are the scan roots (each named by its full path). */
  top: DirNode;
  nodes: DirNode[];
  largest: FileEntry[];
  progress: WalkProgress;
  cancelled: boolean;
}

export async function walk(options: WalkOptions): Promise<WalkResult> {
  const nodes: DirNode[] = [];
  const top = newNode(-1, '', null);
  const largest = new LargestFiles(options.largestCount, options.largestMinBytes);
  const progress: WalkProgress = {
    files: 0,
    folders: 0,
    bytes: 0,
    errors: 0,
    links: 0,
    currentPath: '',
  };
  const queue: { node: DirNode; path: string }[] = [];
  const seenLinks = new Set<string>();

  const addFolder = (name: string, parent: DirNode, fullPath: string): DirNode | null => {
    const node = newNode(nodes.length, name, parent);
    nodes.push(node);
    parent.children.push(node);
    progress.folders++;
    const lower = fullPath.toLowerCase();
    const skip = options.skipFolder?.(lower) ?? null;
    if (skip) {
      node.skipped = skip;
      return null;
    }
    if (options.keepAllFiles?.(lower)) node.allFiles = [];
    return node;
  };

  for (const root of options.roots) {
    const full = win.resolve(root);
    const node = addFolder(full, top, full);
    if (node) queue.push({ node, path: full });
  }

  const visit = async (node: DirNode, dirPath: string) => {
    const paused = options.whilePaused?.();
    if (paused) await paused;
    if (options.signal?.aborted) return;
    progress.currentPath = dirPath;
    let dir;
    try {
      dir = await opendir(dirPath, { bufferSize: 128 });
    } catch {
      node.skipped = 'denied';
      progress.errors++;
      return;
    }
    const fileNames: string[] = [];
    const flush = async () => {
      const names = fileNames.splice(0);
      await Promise.all(
        names.map(async (name) => {
          const full = win.join(dirPath, name);
          try {
            const s = await lstat(full);
            // Hard links (e.g. package-manager stores) are one file in several places: its
            // bytes are counted once, so totals match the space really used.
            let bytes = s.size;
            if (s.nlink > 1) {
              const key = `${s.dev}:${s.ino}`;
              if (seenLinks.has(key)) bytes = 0;
              else seenLinks.add(key);
            }
            const file: FileEntry = {
              name,
              dir: node,
              bytes,
              mtimeMs: s.mtimeMs,
              usedMs: Math.max(s.mtimeMs, s.atimeMs),
            };
            node.ownBytes += bytes;
            node.ownFiles++;
            node.newestMs = Math.max(node.newestMs, s.mtimeMs);
            progress.files++;
            progress.bytes += bytes;
            addTopFile(node.topFiles, file, options.topFilesPerFolder);
            node.allFiles?.push(file);
            largest.add(file);
            options.onFile?.(file, full.toLowerCase());
          } catch {
            progress.errors++;
          }
        }),
      );
    };
    try {
      for await (const entry of dir) {
        // Inline (not holdIfPaused) so the common, unpaused case adds no promise per entry.
        const paused = options.whilePaused?.();
        if (paused) await paused;
        if (options.signal?.aborted) break;
        if (entry.isSymbolicLink()) {
          progress.links++;
        } else if (entry.isDirectory()) {
          const full = win.join(dirPath, entry.name);
          const child = addFolder(entry.name, node, full);
          if (child) queue.push({ node: child, path: full });
        } else if (entry.isFile()) {
          fileNames.push(entry.name);
          if (fileNames.length >= options.statBatch) await flush();
        }
      }
      await flush();
    } catch {
      progress.errors++;
    }
    options.onProgress?.(progress);
  };

  await new Promise<void>((resolve) => {
    let active = 0;
    const pump = () => {
      while (active < options.concurrency && queue.length > 0 && !options.signal?.aborted) {
        const next = queue.pop()!;
        active++;
        void visit(next.node, next.path).finally(() => {
          active--;
          pump();
        });
      }
      if (active === 0 && (queue.length === 0 || options.signal?.aborted)) resolve();
    };
    pump();
  });

  aggregate(nodes); // Also totals the roots into `top`, their parent.
  return {
    top,
    nodes,
    largest: largest.sorted(),
    progress,
    cancelled: options.signal?.aborted ?? false,
  };
}
