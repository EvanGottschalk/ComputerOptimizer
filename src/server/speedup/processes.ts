/**
 * The processes list with CPU use, and "End task" with its safety rules:
 *  - only processes in this user's own Windows session,
 *  - never Windows itself, security software or the desktop (PROCESSES.criticalNames),
 *  - never this app (its own server and launcher processes),
 *  - the pid must still belong to the same program when ending it (pids get reused).
 */
import { PROCESSES } from '@config/speedup_config';
import { PROTECTED_PIDS_ENV } from '@config/app_config';
import type { ProcessView } from '@/lib/speedupTypes';
import type { ActivityLog } from '@/server/log/activityLog';
import type { ProcessList } from '@/server/platform/types';

const CRITICAL = new Set<string>(PROCESSES.criticalNames);

/** Pids of this app (server + parents set by the launcher), never offered for ending. */
export function ownPids(env: Record<string, string | undefined> = process.env): Set<number> {
  const pids = new Set<number>([process.pid, process.ppid]);
  for (const p of (env[PROTECTED_PIDS_ENV] ?? '').split(',')) {
    const n = Number(p);
    if (Number.isInteger(n) && n > 0) pids.add(n);
  }
  return pids;
}

export function canEnd(
  p: ProcessList['processes'][number],
  session: number,
  own: Set<number>,
): boolean {
  return (
    p.session === session &&
    session !== 0 &&
    !own.has(p.pid) &&
    !CRITICAL.has(p.name.toLowerCase().replace(/\.exe$/, ''))
  );
}

/** Turns successive raw lists into CPU percentages (CPU time used since the last reading). */
export function createCpuTracker(cores: number, now: () => number = Date.now) {
  let last: { at: number; cpu: Map<number, number> } | null = null;
  return (list: ProcessList, own: Set<number> = ownPids()): ProcessView[] => {
    const at = now();
    const cpu = new Map<number, number>();
    const elapsed = last ? (at - last.at) / 1000 : 0;
    const rows = list.processes.map((p) => {
      if (p.cpuSeconds !== null) cpu.set(p.pid, p.cpuSeconds);
      const before = last?.cpu.get(p.pid);
      const percent =
        elapsed > 0 && p.cpuSeconds !== null && before !== undefined
          ? Math.min(100, Math.max(0, ((p.cpuSeconds - before) / elapsed / cores) * 100))
          : null;
      return {
        pid: p.pid,
        name: p.name,
        cpuPercent: percent,
        memoryBytes: p.memoryBytes,
        canEnd: canEnd(p, list.session, own),
      };
    });
    last = { at, cpu };
    return rows
      .sort((a, b) => (b.cpuPercent ?? 0) - (a.cpuPercent ?? 0) || b.memoryBytes - a.memoryBytes)
      .slice(0, PROCESSES.maxRows);
  };
}

export type EndOutcome = 'ended' | 'not-allowed' | 'gone' | 'failed';

/** Ends one process, after re-checking it's still the same, allowed program. */
export async function endProcess(
  pid: number,
  expectedName: string,
  deps: {
    list: () => Promise<ProcessList>;
    log: ActivityLog;
    kill?: (pid: number) => void;
    own?: Set<number>;
  },
): Promise<{ outcome: EndOutcome; message?: string }> {
  const list = await deps.list();
  const p = list.processes.find((x) => x.pid === pid);
  if (!p || p.name.toLowerCase() !== expectedName.toLowerCase()) return { outcome: 'gone' };
  if (!canEnd(p, list.session, deps.own ?? ownPids())) return { outcome: 'not-allowed' };

  let result: { outcome: EndOutcome; message?: string } = { outcome: 'ended' };
  try {
    (deps.kill ?? ((id) => process.kill(id)))(pid);
  } catch (error) {
    result = { outcome: 'failed', message: error instanceof Error ? error.message : String(error) };
  }
  await deps.log.append({
    action: 'process-end',
    target: `${p.name} (${pid})`,
    outcome: result.outcome === 'ended' ? 'done' : 'failed',
    ...(result.message ? { detail: result.message } : {}),
  });
  return result;
}
