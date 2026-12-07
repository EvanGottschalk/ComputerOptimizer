// Speed up: live readings, startup apps, processes, power plans and the Quick wins rules.
// Every change made here is reversible except ending a process (which asks first).

// How often the screens refresh while visible (ms).
export const SPEEDUP_POLL = {
  snapshotMs: 2_000,
  processesMs: 4_000,
  recommendationsMs: 15_000,
} as const;

// CPU use is measured over at least this long when there's no recent earlier reading.
export const CPU_SAMPLE_MS = 300;
// An earlier reading older than this is too stale to compare against.
export const CPU_SAMPLE_MAX_AGE_MS = 10_000;

// Processes list.
export const PROCESSES = {
  // Programs shown (sorted by CPU, then memory). Processes of the same program share one
  // expandable line, and a program's processes are always all included.
  maxGroups: 60,
  // Most processes ended in one "End task" on a grouped line.
  maxGroupEnd: 500,
  // Never offered "End task": Windows itself, security software, and the desktop shell.
  // Lowercase names without ".exe".
  criticalNames: [
    'system',
    'idle',
    'registry',
    'secure system',
    'memory compression',
    'smss',
    'csrss',
    'wininit',
    'winlogon',
    'services',
    'lsass',
    'lsaiso',
    'svchost',
    'dwm',
    'fontdrvhost',
    'sihost',
    'ctfmon',
    'taskhostw',
    'explorer',
    'runtimebroker',
    'startmenuexperiencehost',
    'shellexperiencehost',
    'searchhost',
    'textinputhost',
    'spoolsv',
    'audiodg',
    'conhost',
    'dllhost',
    'wudfhost',
    'msmpeng',
    'mssense',
    'nissrv',
    'securityhealthservice',
    'securityhealthsystray',
    'smartscreen',
    'mpdefendercoreservice',
  ],
} as const;

// Startup apps: where Task Manager keeps the enabled / disabled flag (under HKCU).
export const STARTUP_APPROVED = {
  // Our scope 'user' only; 'machine' items need admin rights (info only in V1).
  keys: {
    registry: 'Run',
    folder: 'StartupFolder',
  },
  // First byte of the flag: even = enabled, odd = disabled (Task Manager's convention).
  enabledByte: 0x02,
  disabledByte: 0x03,
  // The flag is 12 bytes: 4 flag bytes + an 8-byte FILETIME of when it was disabled.
  length: 12,
} as const;

// Built-in Windows power plans.
export const POWER_PLANS = {
  balanced: '381b4222-f694-41f0-9685-ff5bb260df2e',
  highPerformance: '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c',
  powerSaver: 'a1841308-3541-4fab-bc81-f71556f20b4a',
} as const;

// Quick wins thresholds.
export const QUICK_WINS = {
  restartAfterDays: 7,
  lowDiskFreeFraction: 0.15,
  manyStartupApps: 8,
  heavyCpuPercent: 25,
  heavyMemoryBytes: 2 * 1024 * 1024 * 1024,
  // Safe items found by the last scan worth a nudge.
  safeCleanupBytes: 1024 * 1024 * 1024,
} as const;
