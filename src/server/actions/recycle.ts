/**
 * Moves files and folders to the Recycle Bin. Never deletes anything permanently.
 *
 * Every item goes through the pathGuard first. Approved items are moved in one batch; each
 * is then checked on disk, and any still there is retried on its own to find out why.
 * The whole run is written to the activity log as one entry with per-item results.
 */
import { lstat, open } from 'node:fs/promises';
import trash from 'trash';
import type { ActivityLog } from '@/server/log/activityLog';
import {
  assertMutable,
  type GuardContext,
  type GuardFs,
  type GuardReason,
} from '@/server/safety/pathGuard';

export interface RecycleItem {
  /** Server-side id the UI selected (Phase 3 maps ids to paths; the UI never sends paths). */
  id: string;
  path: string;
  bytes: number;
}

export type RecycleOutcome = 'moved' | 'blocked' | 'missing' | 'in-use' | 'failed';

export interface RecycleResult {
  id: string;
  path: string;
  bytes: number;
  outcome: RecycleOutcome;
  /** For 'blocked': the guard's reason. For 'failed': the error message. */
  reason?: GuardReason | string;
}

export interface RecycleSummary {
  results: RecycleResult[];
  movedBytes: number;
  counts: Record<RecycleOutcome, number>;
}

// Machine-readable reasons (the UI maps them to text).
const DUPLICATE_REASON = 'duplicate';
const STILL_PRESENT_REASON = 'still-present';

/** Moves the given absolute paths to the Recycle Bin. */
export type Mover = (paths: string[]) => Promise<void>;

/** `glob: false` matters: a file named "[draft]*.txt" must never expand to other files. */
export const recycleBinMover: Mover = (paths) => trash(paths, { glob: false });

export interface RecycleDeps {
  guard: GuardContext;
  log: ActivityLog;
  mover?: Mover;
  guardFs?: GuardFs;
}

async function exists(p: string): Promise<boolean> {
  try {
    await lstat(p);
    return true;
  } catch {
    return false;
  }
}

/** A file another program holds open can't be opened for writing either. */
async function isLocked(p: string): Promise<boolean> {
  try {
    const handle = await open(p, 'r+');
    await handle.close();
    return false;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code === 'EBUSY' || code === 'EPERM' || code === 'EACCES';
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function recycleItems(
  items: RecycleItem[],
  deps: RecycleDeps,
): Promise<RecycleSummary> {
  const mover = deps.mover ?? recycleBinMover;
  const ordered: RecycleResult[] = new Array(items.length);
  const approved: { index: number; path: string }[] = [];
  const seen = new Set<string>();

  for (const [index, item] of items.entries()) {
    const verdict = await assertMutable(item.path, deps.guard, deps.guardFs);
    if (!verdict.ok) {
      const outcome = verdict.reason === 'not-found' ? 'missing' : 'blocked';
      ordered[index] = { ...item, outcome, reason: verdict.reason };
    } else if (seen.has(verdict.path.toLowerCase())) {
      // The same file listed twice: it is moved once, and counted once.
      ordered[index] = { ...item, bytes: 0, outcome: 'missing', reason: DUPLICATE_REASON };
    } else {
      seen.add(verdict.path.toLowerCase());
      approved.push({ index, path: verdict.path });
    }
  }

  if (approved.length > 0) {
    // A batch failure is fine: every item is verified on disk below.
    await mover(approved.map((a) => a.path)).catch(() => undefined);

    for (const { index, path } of approved) {
      const item = items[index]!;
      if (!(await exists(path))) {
        ordered[index] = { ...item, outcome: 'moved' };
        continue;
      }
      let failure: string | undefined;
      try {
        await mover([path]);
      } catch (error) {
        failure = errorMessage(error);
      }
      if (!(await exists(path))) {
        ordered[index] = { ...item, outcome: 'moved' };
      } else if (await isLocked(path)) {
        ordered[index] = { ...item, outcome: 'in-use' };
      } else {
        ordered[index] = { ...item, outcome: 'failed', reason: failure ?? STILL_PRESENT_REASON };
      }
    }
  }

  const counts: Record<RecycleOutcome, number> = {
    moved: 0,
    blocked: 0,
    missing: 0,
    'in-use': 0,
    failed: 0,
  };
  let movedBytes = 0;
  for (const r of ordered) {
    counts[r.outcome]++;
    if (r.outcome === 'moved') movedBytes += r.bytes;
  }

  if (ordered.length > 0) {
    await deps.log.append({
      action: 'recycle',
      // For batch actions the target is the item count; the UI words it.
      target: String(ordered.length),
      outcome:
        counts.moved === ordered.length
          ? 'done'
          : counts.moved > 0
            ? 'partial'
            : counts.blocked === ordered.length
              ? 'blocked'
              : 'failed',
      bytes: movedBytes,
      items: ordered.map((r) => ({
        path: r.path,
        bytes: r.bytes,
        outcome: r.outcome,
        ...(r.reason ? { reason: r.reason } : {}),
      })),
    });
  }

  return { results: ordered, movedBytes, counts };
}
