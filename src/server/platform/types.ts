// What the app needs from the operating system. Windows is the only implementation in V1
// (windows.ts); the UI and API never call the OS directly, so others can be added later.
import { z } from 'zod';

export const driveSchema = z.object({
  mount: z.string(),
  label: z.string(),
  fileSystem: z.string(),
  totalBytes: z.number().nonnegative(),
  freeBytes: z.number().nonnegative(),
  isSystem: z.boolean(),
});
export type Drive = z.infer<typeof driveSchema>;

export const knownFoldersSchema = z.object({
  profile: z.string(),
  desktop: z.string(),
  documents: z.string(),
  downloads: z.string(),
  pictures: z.string(),
  videos: z.string(),
  music: z.string(),
  localAppData: z.string(),
  roamingAppData: z.string(),
  temp: z.string(),
  startup: z.string(),
  commonStartup: z.string(),
  windows: z.string(),
  programFiles: z.string(),
  programFilesX86: z.string(),
  programData: z.string(),
});
export type KnownFolders = z.infer<typeof knownFoldersSchema>;

export const recycleBinInfoSchema = z.object({
  bytes: z.number().nonnegative(),
  items: z.number().int().nonnegative(),
});
export type RecycleBinInfo = z.infer<typeof recycleBinInfoSchema>;

/** Raw row from startup-items.ps1. */
export const rawStartupItemSchema = z.object({
  name: z.string(),
  command: z.string(),
  source: z.enum(['registry', 'folder']),
  location: z.string(),
  scope: z.enum(['user', 'machine']),
  approvedKey: z.enum(['Run', 'Run32', 'StartupFolder']),
  approvedByte: z.number().int().nullable(),
  approvedBase64: z.string().nullable(),
  publisher: z.string(),
});

export interface StartupItem {
  /** Stable id derived from where the item is registered. */
  id: string;
  name: string;
  command: string;
  publisher: string;
  source: 'registry' | 'folder';
  location: string;
  /** 'machine' items need admin rights to change: info only in V1. */
  scope: 'user' | 'machine';
  enabled: boolean;
  /** Where the enabled flag lives under StartupApproved, and its current bytes (for undo). */
  approvedKey: 'Run' | 'Run32' | 'StartupFolder';
  approvedBase64: string | null;
}

export const processListSchema = z.object({
  session: z.number().int(),
  processes: z.array(
    z.object({
      pid: z.number().int(),
      name: z.string(),
      cpuSeconds: z.number().nullable(),
      memoryBytes: z.number().nonnegative(),
      session: z.number().int(),
    }),
  ),
});
export type ProcessList = z.infer<typeof processListSchema>;

export const powerPlanSchema = z.object({
  guid: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/),
  name: z.string(),
  active: z.boolean(),
});
export type PowerPlan = z.infer<typeof powerPlanSchema>;

export interface PlatformAdapter {
  listDrives(): Promise<Drive[]>;
  knownFolders(): Promise<KnownFolders>;
  recycleBinInfo(): Promise<RecycleBinInfo>;
  listStartupItems(): Promise<StartupItem[]>;
  listPowerPlans(): Promise<PowerPlan[]>;
  listProcesses(): Promise<ProcessList>;
  /** Writes a current-user StartupApproved flag; `base64: null` removes it. */
  setStartupApproved(
    key: StartupItem['approvedKey'],
    name: string,
    base64: string | null,
  ): Promise<void>;
  setPowerPlan(guid: string): Promise<void>;
}
