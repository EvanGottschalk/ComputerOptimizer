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
  approvedByte: z.number().int().nullable(),
});

export interface StartupItem {
  /** Stable id derived from where the item is registered. */
  id: string;
  name: string;
  command: string;
  source: 'registry' | 'folder';
  location: string;
  /** 'machine' items need admin rights to change: info only in V1. */
  scope: 'user' | 'machine';
  enabled: boolean;
}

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
}
