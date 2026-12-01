import { handle, json } from '@/server/http';
import { visibleCategories } from '@/server/scan/scanManager';
import { services } from '@/server/services';
import { startupView } from '@/server/speedup/api';
import { quickWins } from '@/server/speedup/quickWins';
import { snapshot } from '@/server/speedup/snapshot';

/** Quick wins. Each source is optional: if one can't be read, its rule is skipped. */
export function GET() {
  return handle(async () => {
    const { platform, scans, processCpu } = services();
    const [snap, startup, plans, processes] = await Promise.all([
      snapshot(),
      platform.listStartupItems().catch(() => null),
      platform.listPowerPlans().catch(() => null),
      platform
        .listProcesses()
        .then(processCpu)
        .catch(() => null),
    ]);
    const latest = scans.latest();
    const safeCleanupBytes = latest?.result
      ? visibleCategories(latest.result)
          .filter((c) => c.safety === 'safe')
          .reduce((s, c) => s + c.bytes, 0)
      : null;
    return json({
      wins: quickWins({
        snapshot: snap,
        startupItems: startup?.map(startupView) ?? null,
        plans,
        processes,
        safeCleanupBytes,
      }),
    });
  });
}
