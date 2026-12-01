// Default user settings. The settings store (src/server/settings/store.ts) merges the user's
// saved settings.json over these. The Settings section (Phase 5) edits them.

export const THEME_OPTIONS = ['dark', 'light', 'system'] as const;
export const SIZE_UNIT_OPTIONS = ['binary', 'decimal'] as const;
export const CONFIRM_STRICTNESS_OPTIONS = ['standard', 'strict'] as const;

export const SETTINGS_DEFAULTS = {
  general: {
    theme: 'dark' as (typeof THEME_OPTIONS)[number],
    sizeUnits: 'binary' as (typeof SIZE_UNIT_OPTIONS)[number],
    autoOpenBrowser: true,
  },
  scanning: {
    // Empty = the user's profile folder.
    roots: [] as string[],
    excludedFolders: [] as string[],
    largeFileThresholdMb: 500,
    oldDownloadDays: 90,
    includeHidden: false,
  },
  safety: {
    // Folders the user has added to the protected list (never cleaned).
    protectedFolders: [] as string[],
    // 'strict' asks for a typed confirmation before moving "Review" items.
    confirmStrictness: 'standard' as (typeof CONFIRM_STRICTNESS_OPTIONS)[number],
  },
};

// Allowed ranges for numeric settings.
export const SETTINGS_LIMITS = {
  largeFileThresholdMb: { min: 10, max: 1_000_000 },
  oldDownloadDays: { min: 7, max: 3_650 },
  maxListEntries: 100,
  maxPathLength: 1_024,
} as const;
