// The JSON the Speed up API returns. Shared by the server (src/server/speedup) and the screens.

export interface SnapshotView {
  /** 0..1 across all cores. */
  cpu: number;
  cpuCores: number;
  memoryTotal: number;
  memoryUsed: number;
  /** The drive Windows is on. */
  systemDrive: { mount: string; totalBytes: number; freeBytes: number } | null;
  uptimeSeconds: number;
}

export interface ProcessView {
  pid: number;
  name: string;
  /** 0..100 of the whole computer, since the previous reading (null on the first). */
  cpuPercent: number | null;
  memoryBytes: number;
  /** Whether the app offers "End task" for it. */
  canEnd: boolean;
}

export interface StartupItemView {
  id: string;
  name: string;
  command: string;
  publisher: string;
  source: 'registry' | 'folder';
  location: string;
  scope: 'user' | 'machine';
  enabled: boolean;
}

export interface PowerPlanView {
  guid: string;
  name: string;
  active: boolean;
}

/** A change that can be undone: the activity entry id to undo it with. */
export interface ChangeResultView {
  activityId: string;
}

export type QuickWinId =
  'restart' | 'lowDisk' | 'startupApps' | 'heavyProcess' | 'powerSaver' | 'safeCleanup';

export interface QuickWinView {
  id: QuickWinId;
  /** Values the copy needs (sizes, counts, names). */
  values: Record<string, string | number>;
}
