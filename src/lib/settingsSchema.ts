// Shape and limits of the user's settings. Shared by the server store and (Phase 5) the
// Settings forms. Defaults and limits live in config/settings_defaults.ts.
import { z } from 'zod';
import {
  CONFIRM_STRICTNESS_OPTIONS,
  SETTINGS_DEFAULTS,
  SETTINGS_LIMITS,
  SIZE_UNIT_OPTIONS,
  THEME_OPTIONS,
} from '@config/settings_defaults';

const folderList = z
  .array(z.string().trim().min(1).max(SETTINGS_LIMITS.maxPathLength))
  .max(SETTINGS_LIMITS.maxListEntries);

export const settingsSchema = z.object({
  general: z.object({
    theme: z.enum(THEME_OPTIONS),
    sizeUnits: z.enum(SIZE_UNIT_OPTIONS),
    autoOpenBrowser: z.boolean(),
  }),
  scanning: z.object({
    roots: folderList,
    excludedFolders: folderList,
    largeFileThresholdMb: z
      .number()
      .int()
      .min(SETTINGS_LIMITS.largeFileThresholdMb.min)
      .max(SETTINGS_LIMITS.largeFileThresholdMb.max),
    oldDownloadDays: z
      .number()
      .int()
      .min(SETTINGS_LIMITS.oldDownloadDays.min)
      .max(SETTINGS_LIMITS.oldDownloadDays.max),
    includeHidden: z.boolean(),
  }),
  safety: z.object({
    protectedFolders: folderList,
    confirmStrictness: z.enum(CONFIRM_STRICTNESS_OPTIONS),
  }),
});

export type Settings = z.infer<typeof settingsSchema>;
export type SettingsSection = keyof Settings;

/** A partial update: any subset of sections and fields. Unknown keys are rejected. */
export const settingsPatchSchema = z.strictObject({
  general: settingsSchema.shape.general.partial().strict().optional(),
  scanning: settingsSchema.shape.scanning.partial().strict().optional(),
  safety: settingsSchema.shape.safety.partial().strict().optional(),
});

export type SettingsPatch = z.infer<typeof settingsPatchSchema>;

export function defaultSettings(): Settings {
  return structuredClone(SETTINGS_DEFAULTS);
}
