// Live system readings from Node itself (no PowerShell), cheap enough to poll every few seconds.
import { statfs } from 'node:fs/promises';
import os from 'node:os';
import { CPU_SAMPLE_MAX_AGE_MS, CPU_SAMPLE_MS } from '@config/speedup_config';
import type { SnapshotView } from '@/lib/speedupTypes';

interface CpuSample {
  at: number;
  idle: number;
  total: number;
}

export function cpuSample(cpus: os.CpuInfo[] = os.cpus(), at: number = Date.now()): CpuSample {
  let idle = 0;
  let total = 0;
  for (const c of cpus) {
    const t = c.times;
    idle += t.idle;
    total += t.user + t.nice + t.sys + t.idle + t.irq;
  }
  return { at, idle, total };
}

/** Busy share (0..1) between two samples. */
export function cpuBusy(a: CpuSample, b: CpuSample): number {
  const total = b.total - a.total;
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, 1 - (b.idle - a.idle) / total));
}

let previous: CpuSample | null = null;

async function cpuNow(): Promise<number> {
  let start = previous;
  if (!start || Date.now() - start.at > CPU_SAMPLE_MAX_AGE_MS) {
    start = cpuSample();
    await new Promise((r) => setTimeout(r, CPU_SAMPLE_MS));
  }
  const end = cpuSample();
  previous = end;
  return cpuBusy(start, end);
}

async function systemDrive(): Promise<SnapshotView['systemDrive']> {
  const mount = process.env.SystemDrive ?? 'C:';
  try {
    const s = await statfs(`${mount}\\`);
    return { mount, totalBytes: s.blocks * s.bsize, freeBytes: s.bavail * s.bsize };
  } catch {
    return null;
  }
}

export async function snapshot(): Promise<SnapshotView> {
  const [cpu, drive] = await Promise.all([cpuNow(), systemDrive()]);
  const total = os.totalmem();
  return {
    cpu,
    cpuCores: os.cpus().length,
    memoryTotal: total,
    memoryUsed: total - os.freemem(),
    systemDrive: drive,
    uptimeSeconds: Math.round(os.uptime()),
  };
}
