import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { POWER_PLANS, QUICK_WINS } from '@config/speedup_config';
import type { SnapshotView } from '@/lib/speedupTypes';
import { createActivityLog, type ActivityLog } from '@/server/log/activityLog';
import type { PlatformAdapter, PowerPlan, ProcessList, StartupItem } from '@/server/platform/types';
import {
  approvedFlag,
  fileTimeBytes,
  setPowerPlan,
  setStartupEnabled,
  undoChange,
} from '@/server/speedup/changes';
import { groupProcesses } from '@/lib/processGroups';
import {
  canEnd,
  createCpuTracker,
  endProcess,
  endProcessGroup,
  ownPids,
} from '@/server/speedup/processes';
import { quickWins } from '@/server/speedup/quickWins';
import { cpuBusy, cpuSample } from '@/server/speedup/snapshot';

let dir: string;
let log: ActivityLog;
beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'co-speedup-'));
  log = createActivityLog(dir);
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

/** An in-memory Windows: startup flags and power plans that the code can change. */
function fakePlatform() {
  const flags = new Map<string, string | null>([['Run|Discord', null]]);
  let active: string = POWER_PLANS.balanced;
  const plans = (): PowerPlan[] =>
    [
      { guid: POWER_PLANS.balanced, name: 'Balanced' },
      { guid: POWER_PLANS.powerSaver, name: 'Power saver' },
    ].map((p) => ({ ...p, active: p.guid === active }));
  const item = (name: string, scope: 'user' | 'machine', key: 'Run' | 'Run32'): StartupItem => {
    const flag = flags.get(`${key}|${name}`) ?? null;
    const byte = flag ? Buffer.from(flag, 'base64')[0]! : null;
    return {
      id: `${name}-id`.padEnd(16, '0').slice(0, 16),
      name,
      command: `${name}.exe`,
      publisher: 'Test',
      source: 'registry',
      location: 'HKCU\\Run',
      scope,
      enabled: byte === null || byte % 2 === 0,
      approvedKey: key,
      approvedBase64: flag,
    };
  };
  const platform = {
    listStartupItems: async () => [
      item('Discord', 'user', 'Run'),
      item('Vendor', 'machine', 'Run32'),
    ],
    setStartupApproved: async (key: string, name: string, b64: string | null) => {
      flags.set(`${key}|${name}`, b64);
    },
    listPowerPlans: async () => plans(),
    setPowerPlan: async (guid: string) => {
      active = guid;
    },
  } as unknown as PlatformAdapter;
  return { platform, flags, activeGuid: () => active };
}

describe('StartupApproved flag', () => {
  it('writes 12 bytes: 02 for on; 03 plus the time for off', () => {
    const on = Buffer.from(approvedFlag(true), 'base64');
    expect([...on]).toEqual([2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const off = Buffer.from(approvedFlag(false, Date.UTC(2026, 10, 30)), 'base64');
    expect(off).toHaveLength(12);
    expect(off[0]).toBe(3);
    expect(off.subarray(4).equals(fileTimeBytes(Date.UTC(2026, 10, 30)))).toBe(true);
  });

  it('converts to Windows FILETIME', () => {
    // 1970-01-01 is 116444736000000000 ticks after 1601-01-01.
    expect(fileTimeBytes(0).readBigUInt64LE()).toBe(116_444_736_000_000_000n);
  });
});

describe('startup toggles and undo', () => {
  it('disables a user item, then undo restores the exact previous state', async () => {
    const { platform, flags } = fakePlatform();
    const res = await setStartupEnabled('Discord-id000000', false, { platform, log });
    expect(res.ok).toBe(true);
    expect(Buffer.from(flags.get('Run|Discord')!, 'base64')[0]).toBe(3);

    const undo = await undoChange(res.ok ? res.entry.id : '', { platform, log });
    expect(undo.ok).toBe(true);
    expect(flags.get('Run|Discord')).toBeNull(); // There was no flag before.
    expect(await undoChange(res.ok ? res.entry.id : '', { platform, log })).toEqual({
      ok: false,
      code: 'already-undone',
    });
  });

  it('refuses machine-wide items, unknown ids and no-op changes', async () => {
    const { platform } = fakePlatform();
    const deps = { platform, log };
    expect(await setStartupEnabled('Vendor-id0000000', false, deps)).toEqual({
      ok: false,
      code: 'admin-required',
    });
    expect(await setStartupEnabled('nope', false, deps)).toEqual({ ok: false, code: 'not-found' });
    expect(await setStartupEnabled('Discord-id000000', true, deps)).toEqual({
      ok: false,
      code: 'unchanged',
    });
  });
});

describe('power plans and undo', () => {
  it('switches to a listed plan and undo switches back', async () => {
    const { platform, activeGuid } = fakePlatform();
    const res = await setPowerPlan(POWER_PLANS.powerSaver.toUpperCase(), { platform, log });
    expect(res.ok).toBe(true);
    expect(activeGuid()).toBe(POWER_PLANS.powerSaver);
    await undoChange(res.ok ? res.entry.id : '', { platform, log });
    expect(activeGuid()).toBe(POWER_PLANS.balanced);
  });

  it('refuses unknown plans and the plan already active', async () => {
    const { platform } = fakePlatform();
    expect(await setPowerPlan(POWER_PLANS.highPerformance, { platform, log })).toEqual({
      ok: false,
      code: 'not-found',
    });
    expect(await setPowerPlan(POWER_PLANS.balanced, { platform, log })).toEqual({
      ok: false,
      code: 'unchanged',
    });
  });

  it('does not undo entries without undo data, or unknown ids', async () => {
    const { platform } = fakePlatform();
    const plain = await log.append({ action: 'process-end', target: 'x', outcome: 'done' });
    expect(await undoChange(plain.id, { platform, log })).toEqual({
      ok: false,
      code: 'not-undoable',
    });
    expect(await undoChange('missing', { platform, log })).toEqual({
      ok: false,
      code: 'not-found',
    });
  });
});

describe('processes', () => {
  const p = (pid: number, name: string, session = 1, cpuSeconds: number | null = 0) => ({
    pid,
    name,
    cpuSeconds,
    memoryBytes: pid * 1000,
    session,
  });

  it('offers End task only for ordinary apps in this session', () => {
    const own = new Set([500]);
    expect(canEnd(p(1, 'notepad'), 1, own)).toBe(true);
    expect(canEnd(p(2, 'explorer'), 1, own)).toBe(false);
    expect(canEnd(p(3, 'MsMpEng'), 1, own)).toBe(false);
    expect(canEnd(p(4, 'svchost.exe'), 1, own)).toBe(false);
    expect(canEnd(p(5, 'notepad', 0), 1, own)).toBe(false); // Services session.
    expect(canEnd(p(500, 'node'), 1, own)).toBe(false); // This app.
    expect(canEnd(p(6, 'notepad', 0), 0, own)).toBe(false);
  });

  it("knows the app's own pids", () => {
    const pids = ownPids({ CO_PROTECTED_PIDS: '11,22,x,-3' });
    expect(pids.has(process.pid)).toBe(true);
    expect(pids.has(11) && pids.has(22)).toBe(true);
    expect(pids.has(-3)).toBe(false);
  });

  it('turns CPU time into a percentage between readings, busiest first', () => {
    let t = 0;
    const track = createCpuTracker(2, () => t);
    const first = track({ session: 1, processes: [p(1, 'a', 1, 10), p(2, 'b', 1, 5)] }, new Set());
    expect(first.every((r) => r.cpuPercent === null)).toBe(true);
    t = 1000;
    const second = track(
      { session: 1, processes: [p(1, 'a', 1, 10.5), p(2, 'b', 1, 6), p(3, 'c', 1, null)] },
      new Set(),
    );
    expect(second.map((r) => [r.name, r.cpuPercent])).toEqual([
      ['b', 50], // 1 s of CPU over 1 s on 2 cores.
      ['a', 25],
      ['c', null],
    ]);
  });

  it('ends only the same, allowed process, and logs it', async () => {
    const list: ProcessList = { session: 1, processes: [p(10, 'notepad'), p(11, 'explorer')] };
    const killed: number[] = [];
    const deps = {
      list: async () => list,
      log,
      kill: (pid: number) => void killed.push(pid),
      own: new Set<number>(),
    };

    expect(await endProcess(10, 'Notepad', deps)).toEqual({ outcome: 'ended' });
    expect(await endProcess(10, 'chrome', deps)).toEqual({ outcome: 'gone' }); // Pid reused.
    expect(await endProcess(99, 'notepad', deps)).toEqual({ outcome: 'gone' });
    expect(await endProcess(11, 'explorer', deps)).toEqual({ outcome: 'not-allowed' });
    expect(killed).toEqual([10]);

    const failing = {
      ...deps,
      kill: () => {
        throw new Error('Access is denied.');
      },
    };
    expect(await endProcess(10, 'notepad', failing)).toEqual({
      outcome: 'failed',
      message: 'Access is denied.',
    });
    const entries = (await log.list()).entries;
    expect(entries.map((e) => e.outcome)).toEqual(['failed', 'done']);
  });

  it('groups processes of the same program, summing their readings', () => {
    const view = (pid: number, name: string, cpuPercent: number | null, canEnd = true) => ({
      pid,
      name,
      cpuPercent,
      memoryBytes: pid * 1000,
      canEnd,
    });
    const groups = groupProcesses([
      view(1, 'brave', 2),
      view(2, 'notepad', 3),
      view(3, 'Brave', 1.5),
      view(4, 'brave', null),
      view(5, 'idle', null, false),
    ]);
    expect(groups.map((g) => [g.name, g.cpuPercent, g.memoryBytes, g.processes.length])).toEqual([
      ['brave', 3.5, 8000, 3], // Busiest program first; names match in any case.
      ['notepad', 3, 2000, 1],
      ['idle', null, 5000, 1], // Nothing measured yet.
    ]);
    expect(groups[0]!.processes.map((p) => p.pid)).toEqual([1, 3, 4]);
    expect(groups[0]!.canEnd).toBe(true);
    expect(groupProcesses([view(1, 'a', 0), view(2, 'a', 0, false)])[0]!.canEnd).toBe(false);
  });

  it('limits the list by program, keeping every process of the programs shown', () => {
    const track = createCpuTracker(1, () => 0);
    const many = Array.from({ length: 70 }, (_, i) => p(i + 1, `app${i}`));
    const rows = track({ session: 1, processes: [...many, p(500, 'app69'), p(501, 'app69')] });
    const names = new Set(rows.map((r) => r.name));
    expect(names.size).toBe(60);
    expect(rows.filter((r) => r.name === 'app69')).toHaveLength(3); // Biggest program: all of it.
  });

  it('ends a whole program, skipping pids that changed or closed on their own', async () => {
    const list: ProcessList = {
      session: 1,
      processes: [p(20, 'brave'), p(21, 'brave'), p(22, 'brave'), p(23, 'notepad')],
    };
    const killed: number[] = [];
    const counts = await endProcessGroup([20, 21, 22, 23, 99], 'Brave', {
      list: async () => list,
      log,
      own: new Set<number>(),
      kill: (pid) => {
        if (pid === 22) throw Object.assign(new Error('gone'), { code: 'ESRCH' });
        killed.push(pid);
      },
    });
    expect(killed).toEqual([20, 21]);
    expect(counts).toEqual({ ended: 2, 'not-allowed': 0, gone: 3, failed: 0 });
    const entries = (await log.list()).entries;
    expect(entries.at(-1)).toMatchObject({ action: 'process-end', outcome: 'done' });

    const refused = await endProcessGroup([11], 'explorer', {
      list: async () => ({ session: 1, processes: [p(11, 'explorer')] }),
      log,
      own: new Set<number>(),
      kill: () => killed.push(-1),
    });
    expect(refused['not-allowed']).toBe(1);
    expect(killed).not.toContain(-1);
  });
});

describe('quick wins', () => {
  const snap = (over: Partial<SnapshotView> = {}): SnapshotView => ({
    cpu: 0.1,
    cpuCores: 8,
    memoryTotal: 16e9,
    memoryUsed: 8e9,
    systemDrive: { mount: 'C:', totalBytes: 1000, freeBytes: 500 },
    uptimeSeconds: 3600,
    ...over,
  });
  const none = { startupItems: null, plans: null, processes: null, safeCleanupBytes: null };

  it('says nothing for a healthy computer', () => {
    expect(quickWins({ snapshot: snap(), ...none })).toEqual([]);
  });

  it('flags each problem', () => {
    const wins = quickWins({
      snapshot: snap({
        systemDrive: { mount: 'C:', totalBytes: 1000, freeBytes: 100 },
        uptimeSeconds: 10 * 86_400,
      }),
      startupItems: Array.from({ length: QUICK_WINS.manyStartupApps }, (_, i) => ({
        id: String(i),
        name: `app${i}`,
        command: '',
        publisher: '',
        source: 'registry' as const,
        location: '',
        scope: 'user' as const,
        enabled: true,
      })),
      plans: [
        { guid: POWER_PLANS.powerSaver, name: 'Power saver', active: true },
        { guid: POWER_PLANS.balanced, name: 'Balanced', active: false },
      ],
      processes: [
        { pid: 1, name: 'explorer', cpuPercent: 90, memoryBytes: 0, canEnd: false },
        { pid: 2, name: 'game', cpuPercent: 40, memoryBytes: 0, canEnd: true },
      ],
      safeCleanupBytes: QUICK_WINS.safeCleanupBytes,
    });
    expect(wins.map((w) => w.id)).toEqual([
      'lowDisk',
      'safeCleanup',
      'startupApps',
      'heavyProcess',
      'powerSaver',
      'restart',
    ]);
    expect(wins.find((w) => w.id === 'heavyProcess')!.values.name).toBe('game');
    expect(wins.find((w) => w.id === 'restart')!.values.days).toBe(10);
  });
});

describe('CPU sampling', () => {
  it('measures the busy share between samples', () => {
    const cpu = (idle: number, busy: number) =>
      ({ model: '', speed: 0, times: { user: busy, nice: 0, sys: 0, idle, irq: 0 } }) as os.CpuInfo;
    const a = cpuSample([cpu(100, 100)], 0);
    const b = cpuSample([cpu(150, 250)], 1000);
    expect(cpuBusy(a, b)).toBeCloseTo(0.75);
    expect(cpuBusy(a, a)).toBe(0);
  });
});
