/**
 * The reversible Speed up changes. Each records what it replaced in the activity log, so
 * `undoChange()` can put it back exactly.
 *
 *  - Startup apps: only the current user's items, via Task Manager's StartupApproved flag.
 *    The app's Run entry / shortcut is never touched.
 *  - Power plans: only plans Windows lists, via powercfg.
 */
import { STARTUP_APPROVED } from '@config/speedup_config';
import type { ActivityEntry, ActivityLog } from '@/server/log/activityLog';
import type { PlatformAdapter, StartupItem } from '@/server/platform/types';

export type ChangeOutcome =
  | { ok: true; entry: ActivityEntry }
  | {
      ok: false;
      code: 'not-found' | 'admin-required' | 'unchanged' | 'not-undoable' | 'already-undone';
    };

const UNDO_STARTUP = 'startup-approved';
const UNDO_POWER = 'power-plan';

/** Windows FILETIME (100 ns ticks since 1601) for a JS time, as 8 little-endian bytes. */
export function fileTimeBytes(ms: number): Buffer {
  const ticks = (BigInt(Math.round(ms)) + 11_644_473_600_000n) * 10_000n;
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64LE(ticks);
  return buf;
}

/** The 12-byte StartupApproved flag Task Manager writes. */
export function approvedFlag(enabled: boolean, now: number = Date.now()): string {
  const buf = Buffer.alloc(STARTUP_APPROVED.length);
  buf[0] = enabled ? STARTUP_APPROVED.enabledByte : STARTUP_APPROVED.disabledByte;
  if (!enabled) fileTimeBytes(now).copy(buf, 4);
  return buf.toString('base64');
}

export async function setStartupEnabled(
  id: string,
  enabled: boolean,
  deps: { platform: PlatformAdapter; log: ActivityLog; now?: () => number },
): Promise<ChangeOutcome> {
  const item: StartupItem | undefined = (await deps.platform.listStartupItems()).find(
    (i) => i.id === id,
  );
  if (!item) return { ok: false, code: 'not-found' };
  if (item.scope !== 'user') return { ok: false, code: 'admin-required' };
  if (item.enabled === enabled) return { ok: false, code: 'unchanged' };

  const next = approvedFlag(enabled, deps.now?.() ?? Date.now());
  await deps.platform.setStartupApproved(item.approvedKey, item.name, next);
  const entry = await deps.log.append({
    action: 'startup-toggle',
    target: item.name,
    outcome: 'done',
    detail: enabled ? 'enabled' : 'disabled',
    undo: {
      kind: UNDO_STARTUP,
      data: { key: item.approvedKey, name: item.name, previous: item.approvedBase64 },
    },
  });
  return { ok: true, entry };
}

export async function setPowerPlan(
  guid: string,
  deps: { platform: PlatformAdapter; log: ActivityLog },
): Promise<ChangeOutcome> {
  const plans = await deps.platform.listPowerPlans();
  const target = plans.find((p) => p.guid === guid.toLowerCase());
  if (!target) return { ok: false, code: 'not-found' };
  const current = plans.find((p) => p.active);
  if (current?.guid === target.guid) return { ok: false, code: 'unchanged' };

  await deps.platform.setPowerPlan(target.guid);
  const entry = await deps.log.append({
    action: 'power-plan',
    target: target.name,
    outcome: 'done',
    ...(current
      ? { undo: { kind: UNDO_POWER, data: { guid: current.guid, name: current.name } } }
      : {}),
  });
  return { ok: true, entry };
}

/** Puts back what an earlier change replaced. Each change can be undone once. */
export async function undoChange(
  entryId: string,
  deps: { platform: PlatformAdapter; log: ActivityLog },
): Promise<ChangeOutcome> {
  const original = await deps.log.get(entryId);
  if (!original) return { ok: false, code: 'not-found' };
  if (!original.undo) return { ok: false, code: 'not-undoable' };
  if ((await deps.log.undoneIds()).has(entryId)) return { ok: false, code: 'already-undone' };

  const data = original.undo.data;
  if (original.undo.kind === UNDO_STARTUP) {
    const key = data.key as StartupItem['approvedKey'];
    if (!['Run', 'Run32', 'StartupFolder'].includes(key))
      return { ok: false, code: 'not-undoable' };
    await deps.platform.setStartupApproved(
      key,
      String(data.name),
      typeof data.previous === 'string' ? data.previous : null,
    );
  } else if (original.undo.kind === UNDO_POWER) {
    const guid = String(data.guid);
    const plans = await deps.platform.listPowerPlans();
    if (!plans.some((p) => p.guid === guid)) return { ok: false, code: 'not-found' };
    await deps.platform.setPowerPlan(guid);
  } else {
    return { ok: false, code: 'not-undoable' };
  }

  const entry = await deps.log.append({
    action: original.action,
    target: original.target,
    outcome: 'done',
    detail: 'undo',
    undoOf: original.id,
  });
  return { ok: true, entry };
}
