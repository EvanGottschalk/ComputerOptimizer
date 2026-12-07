// Groups processes of the same program (e.g. a browser's many helper processes) into one line.
// Shared by the server (which limits the list by group) and the Processes screen.
import type { ProcessView } from '@/lib/speedupTypes';

export interface ProcessGroup {
  /** Lowercase name: processes with the same name, in any case, are one program. */
  key: string;
  /** Name as Windows shows it (from the busiest process). */
  name: string;
  /** Sum of the known readings; null while none has been measured yet. */
  cpuPercent: number | null;
  memoryBytes: number;
  /** True only when every process in the group may be ended. */
  canEnd: boolean;
  /** Busiest first. */
  processes: ProcessView[];
}

export const processGroupKey = (name: string) => name.toLowerCase();

/** Busiest first: CPU, then memory. */
const busiest = <T extends { cpuPercent: number | null; memoryBytes: number }>(a: T, b: T) =>
  (b.cpuPercent ?? 0) - (a.cpuPercent ?? 0) || b.memoryBytes - a.memoryBytes;

export function groupProcesses(rows: ProcessView[]): ProcessGroup[] {
  const byKey = new Map<string, ProcessView[]>();
  for (const row of rows) {
    const key = processGroupKey(row.name);
    const list = byKey.get(key);
    if (list) list.push(row);
    else byKey.set(key, [row]);
  }
  const groups: ProcessGroup[] = [];
  for (const [key, list] of byKey) {
    const processes = [...list].sort(busiest);
    const measured = processes.filter((p) => p.cpuPercent !== null);
    groups.push({
      key,
      name: processes[0]!.name,
      cpuPercent: measured.length ? measured.reduce((s, p) => s + p.cpuPercent!, 0) : null,
      memoryBytes: processes.reduce((s, p) => s + p.memoryBytes, 0),
      canEnd: processes.every((p) => p.canEnd),
      processes,
    });
  }
  return groups.sort(busiest);
}
