// Quick wins: a short list of fixes worth making, from simple rules (QUICK_WINS thresholds).
import { POWER_PLANS, QUICK_WINS } from '@config/speedup_config';
import type {
  PowerPlanView,
  ProcessView,
  QuickWinView,
  SnapshotView,
  StartupItemView,
} from '@/lib/speedupTypes';

const DAY_SECONDS = 86_400;

export interface QuickWinInput {
  snapshot: SnapshotView;
  startupItems: StartupItemView[] | null;
  plans: PowerPlanView[] | null;
  processes: ProcessView[] | null;
  /** Safe bytes the latest finished scan found (null: no scan yet). */
  safeCleanupBytes: number | null;
}

export function quickWins(input: QuickWinInput): QuickWinView[] {
  const wins: QuickWinView[] = [];
  const { snapshot } = input;

  const drive = snapshot.systemDrive;
  if (
    drive &&
    drive.totalBytes > 0 &&
    drive.freeBytes / drive.totalBytes < QUICK_WINS.lowDiskFreeFraction
  ) {
    wins.push({ id: 'lowDisk', values: { free: drive.freeBytes, mount: drive.mount } });
  }

  if (input.safeCleanupBytes !== null && input.safeCleanupBytes >= QUICK_WINS.safeCleanupBytes) {
    wins.push({ id: 'safeCleanup', values: { bytes: input.safeCleanupBytes } });
  }

  const enabledStartup = (input.startupItems ?? []).filter((i) => i.enabled).length;
  if (enabledStartup >= QUICK_WINS.manyStartupApps) {
    wins.push({ id: 'startupApps', values: { count: enabledStartup } });
  }

  const heavy = (input.processes ?? []).find(
    (p) =>
      p.canEnd &&
      ((p.cpuPercent ?? 0) >= QUICK_WINS.heavyCpuPercent ||
        p.memoryBytes >= QUICK_WINS.heavyMemoryBytes),
  );
  if (heavy) {
    wins.push({
      id: 'heavyProcess',
      values: {
        name: heavy.name,
        cpu: Math.round(heavy.cpuPercent ?? 0),
        memory: heavy.memoryBytes,
      },
    });
  }

  const active = (input.plans ?? []).find((p) => p.active);
  const balanced = (input.plans ?? []).find((p) => p.guid === POWER_PLANS.balanced);
  if (active?.guid === POWER_PLANS.powerSaver && balanced) {
    wins.push({ id: 'powerSaver', values: { guid: balanced.guid, name: balanced.name } });
  }

  const days = Math.floor(snapshot.uptimeSeconds / DAY_SECONDS);
  if (days >= QUICK_WINS.restartAfterDays) wins.push({ id: 'restart', values: { days } });

  return wins;
}
