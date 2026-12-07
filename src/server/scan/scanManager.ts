/**
 * Runs scans (one at a time), keeps the latest result in memory, streams progress to
 * listeners, and applies cleanups to the result so the screens stay accurate afterwards.
 */
import { randomUUID } from 'node:crypto';
import { SCAN } from '@config/cleanup_config';
import type { ActivityLog } from '@/server/log/activityLog';
import { recycleItems, type Mover, type RecycleSummary } from '@/server/actions/recycle';
import type { GuardContext } from '@/server/safety/pathGuard';
import {
  createDetector,
  type CategoryResult,
  type CleanupItem,
  type DetectSettings,
  type LargeFileRow,
  type ScanLocations,
} from './categories';
import { nodePath, subtract, type DirNode } from './tree';
import { walk, type WalkProgress } from './walker';

export type ScanStatus = 'running' | 'done' | 'cancelled' | 'failed';

export interface ScanContext {
  locations: ScanLocations;
  settings: DetectSettings;
  /** Guard for suggestions and cleanups; its allowedRoots are the scan roots. */
  guard: GuardContext;
  excluded: string[];
}

export interface ScanResult {
  top: DirNode;
  nodes: DirNode[];
  categories: CategoryResult[];
  largeFiles: LargeFileRow[];
  /** Everything that can be cleaned, by id. */
  items: Map<string, CleanupItem | LargeFileRow>;
  /** Lowercase paths already moved to the Recycle Bin. */
  removed: Set<string>;
}

export interface Scan {
  id: string;
  roots: string[];
  status: ScanStatus;
  /** A running scan the user paused: it holds still until resumed or cancelled. */
  paused: boolean;
  startedAt: number;
  finishedAt: number | null;
  progress: WalkProgress;
  error: string | null;
  result: ScanResult | null;
  context: ScanContext;
  /** Settles when the scan has finished. */
  done: Promise<void>;
}

export type ScanEvent =
  { type: 'progress'; progress: WalkProgress } | { type: 'finished'; status: ScanStatus };

export interface ScanManagerDeps {
  /** Builds locations / settings / guard for the given roots. */
  context: (roots: string[]) => Promise<ScanContext>;
  log: () => ActivityLog;
  mover?: Mover;
  now?: () => number;
}

function emptyProgress(): WalkProgress {
  return { files: 0, folders: 0, bytes: 0, errors: 0, links: 0, currentPath: '' };
}

export function createScanManager(deps: ScanManagerDeps) {
  const now = deps.now ?? Date.now;
  const scans = new Map<string, Scan>();
  const listeners = new Map<string, Set<(e: ScanEvent) => void>>();
  const controllers = new Map<string, AbortController>();
  // Paused scans: the promise their walk waits on, and how to release it.
  const pauses = new Map<string, { held: Promise<void>; release: () => void }>();

  const emit = (id: string, event: ScanEvent) => {
    for (const fn of listeners.get(id) ?? []) fn(event);
  };

  const release = (id: string) => {
    pauses.get(id)?.release();
    pauses.delete(id);
  };

  /** Pauses or resumes a running scan. False when there's no running scan with this id. */
  function setPaused(id: string, paused: boolean): boolean {
    const scan = scans.get(id);
    const controller = controllers.get(id);
    if (!scan || !controller || scan.status !== 'running') return false;
    if (paused && !pauses.has(id)) {
      let resolve = () => {};
      const held = new Promise<void>((r) => (resolve = r));
      pauses.set(id, { held, release: resolve });
      // Cancelling a paused scan lets it finish (as cancelled) straight away.
      controller.signal.addEventListener('abort', () => release(id), { once: true });
    } else if (!paused) {
      release(id);
    }
    scan.paused = paused;
    emit(id, { type: 'progress', progress: { ...scan.progress } });
    return true;
  }

  async function run(scan: Scan, signal: AbortSignal) {
    let lastSent = 0;
    try {
      const ctx = scan.context;
      const excluded = ctx.excluded.map((p) => p.toLowerCase());
      const systemRoots = ctx.guard.system.protectedRoots.map((p) => p.toLowerCase());
      const detector = createDetector(ctx.locations, ctx.settings, ctx.guard, now());
      const walked = await walk({
        roots: scan.roots,
        concurrency: SCAN.concurrency,
        statBatch: SCAN.statBatch,
        largestCount: SCAN.largestFilesCount,
        largestMinBytes: SCAN.largestFilesMinBytes,
        topFilesPerFolder: SCAN.topFilesPerFolder,
        skipFolder: (lower) =>
          excluded.includes(lower) ? 'excluded' : systemRoots.includes(lower) ? 'system' : null,
        keepAllFiles: detector.keepAllFiles,
        onFile: detector.onFile,
        signal,
        whilePaused: () => pauses.get(scan.id)?.held ?? null,
        onProgress: (progress) => {
          scan.progress = progress;
          if (now() - lastSent >= SCAN.progressThrottleMs) {
            lastSent = now();
            emit(scan.id, { type: 'progress', progress: { ...progress } });
          }
        },
      });
      scan.progress = walked.progress;
      if (walked.cancelled) {
        scan.status = 'cancelled';
      } else {
        const { categories, largeFiles } = detector.finish(walked);
        const items = new Map<string, CleanupItem | LargeFileRow>();
        for (const row of largeFiles) if (row.safety !== 'protected') items.set(row.id, row);
        for (const c of categories) for (const item of c.items) items.set(item.id, item);
        scan.result = {
          top: walked.top,
          nodes: walked.nodes,
          categories,
          largeFiles,
          items,
          removed: new Set(),
        };
        scan.status = 'done';
      }
    } catch (error) {
      scan.status = 'failed';
      scan.error = error instanceof Error ? error.message : String(error);
    } finally {
      scan.finishedAt = now();
      scan.paused = false;
      release(scan.id);
      controllers.delete(scan.id);
      emit(scan.id, { type: 'progress', progress: { ...scan.progress } });
      emit(scan.id, { type: 'finished', status: scan.status });
    }
  }

  return {
    /** Starts a scan, cancelling any that is running. Resolves once it has started. */
    async start(roots: string[]): Promise<Scan> {
      for (const c of controllers.values()) c.abort();
      const context = await deps.context(roots);
      const scan: Scan = {
        id: randomUUID(),
        roots,
        status: 'running',
        paused: false,
        startedAt: now(),
        finishedAt: null,
        progress: emptyProgress(),
        error: null,
        result: null,
        context,
        done: Promise.resolve(),
      };
      scans.set(scan.id, scan);
      // Keep only the newest scans.
      const ids = [...scans.keys()];
      for (const old of ids.slice(0, Math.max(0, ids.length - SCAN.keepScans - 1))) {
        if (!controllers.has(old)) scans.delete(old);
      }
      const controller = new AbortController();
      controllers.set(scan.id, controller);
      scan.done = run(scan, controller.signal);
      return scan;
    },

    get: (id: string) => scans.get(id) ?? null,

    latest(): Scan | null {
      const all = [...scans.values()];
      return all[all.length - 1] ?? null;
    },

    cancel(id: string): boolean {
      const c = controllers.get(id);
      c?.abort();
      return Boolean(c);
    },

    pause: (id: string) => setPaused(id, true),
    resume: (id: string) => setPaused(id, false),

    subscribe(id: string, fn: (e: ScanEvent) => void): () => void {
      const set = listeners.get(id) ?? new Set();
      set.add(fn);
      listeners.set(id, set);
      return () => set.delete(fn);
    },

    /** Moves the chosen items to the Recycle Bin and updates the scan to match. */
    /**
     * `guard` lets the caller pass the guard as it is NOW (e.g. folders protected in Settings
     * after the scan ran); by default the one from scan time is used.
     */
    async clean(
      id: string,
      itemIds: string[],
      log?: ActivityLog,
      guard?: GuardContext,
    ): Promise<RecycleSummary | null> {
      const scan = scans.get(id);
      if (!scan?.result) return null;
      const result = scan.result;
      const chosen = [...new Set(itemIds)].map((itemId) => ({
        itemId,
        entry: result.items.get(itemId) ?? null,
      }));
      const summary = await recycleItems(
        chosen.map(({ itemId, entry }) => ({
          id: itemId,
          // Unknown ids get an empty path, so the guard refuses them instead of acting.
          // Items already moved come back as "missing".
          path: entry?.path ?? '',
          bytes: entry?.bytes ?? 0,
        })),
        { guard: guard ?? scan.context.guard, log: log ?? deps.log(), mover: deps.mover },
      );
      for (const r of summary.results) {
        if (r.outcome !== 'moved') continue;
        const entry = result.items.get(r.id);
        if (entry) applyRemoval(result, entry);
      }
      return summary;
    },
  };
}

export type ScanManager = ReturnType<typeof createScanManager>;

function isRemoved(result: ScanResult, p: string): boolean {
  const lower = p.toLowerCase();
  for (const r of result.removed) if (lower === r || lower.startsWith(r + '\\')) return true;
  return false;
}

function applyRemoval(result: ScanResult, entry: CleanupItem | LargeFileRow) {
  const lower = entry.path.toLowerCase();
  if (result.removed.has(lower)) return;
  result.removed.add(lower);
  if ('kind' in entry && entry.kind === 'folder' && entry.node) {
    const node = entry.node;
    if (node.parent) {
      subtract(node.parent, node.bytes, node.files);
      node.parent.children = node.parent.children.filter((c) => c !== node);
    }
  } else if (entry.file) {
    const file = entry.file;
    subtract(file.dir, file.bytes, 1);
    file.dir.ownBytes -= file.bytes;
    file.dir.ownFiles -= 1;
    file.dir.topFiles = file.dir.topFiles.filter((f) => f !== file);
    if (file.dir.allFiles) file.dir.allFiles = file.dir.allFiles.filter((f) => f !== file);
  }
}

/** Views of a scan with removed items filtered out. */
export function visibleCategories(result: ScanResult): CategoryResult[] {
  return result.categories.map((c) => {
    const items = c.items.filter((i) => !isRemoved(result, i.path));
    return { ...c, items, bytes: items.reduce((s, i) => s + i.bytes, 0) };
  });
}

export function visibleLargeFiles(result: ScanResult): LargeFileRow[] {
  return result.largeFiles.filter((r) => !isRemoved(result, r.path));
}

export { nodePath };
