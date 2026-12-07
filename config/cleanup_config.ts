// Cleanup rules: what the scanner looks for (categories) and what the pathGuard
// (src/server/safety/pathGuard.ts) never lets anything touch. Paths use forward slashes here.

// The scanner (src/server/scan).
export const SCAN = {
  // Folders read at the same time. Higher is faster on SSDs, but busier.
  concurrency: 16,
  // Files whose details (size, dates) are read at once inside one folder.
  statBatch: 64,
  // How often progress is sent to the browser.
  progressThrottleMs: 250,
  // While a scan sends nothing (e.g. it's paused), a keep-alive is sent this often so the
  // live connection to the browser isn't dropped as idle.
  keepAliveMs: 15_000,
  // The Large files tab lists up to this many of the biggest files…
  largestFilesCount: 5_000,
  // …that are at least this big.
  largestFilesMinBytes: 10 * 1024 * 1024,
  // Biggest files remembered per folder, for the Explore map.
  topFilesPerFolder: 12,
  // Children shown per folder in Explore before the rest are grouped as "smaller items".
  exploreMaxChildren: 40,
  // A finished scan is kept in memory until a new one replaces it.
  keepScans: 1,
} as const;

// Where a category's locations are measured from (resolved from Windows at scan time).
export type LocationBase = 'temp' | 'localAppData' | 'roamingAppData' | 'downloads' | 'desktop';

// A "container" is a folder whose CONTENTS are safe to clear (the folder itself stays).
// `*` matches any one folder name (e.g. a browser profile: Default, Profile 1, …).
export interface ContainerLocation {
  base: LocationBase;
  path: string;
}

const chromium = (root: string): ContainerLocation[] =>
  ['Cache', 'Code Cache', 'GPUCache'].map((cache) => ({
    base: 'localAppData' as const,
    path: `${root}/User Data/*/${cache}`,
  }));

export const CATEGORY_IDS = [
  'temp',
  'browserCache',
  'appCache',
  'installers',
  'oldDownloads',
  'largeFiles',
  'recycleBin',
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export const CLEANUP_CATEGORIES = {
  // Leftovers apps were meant to delete. Only items untouched for a while (may be in use).
  temp: {
    safety: 'safe',
    containers: [{ base: 'temp', path: '' }] as ContainerLocation[],
    minAgeHours: 24,
  },
  // Browsers rebuild these. Profiles, cookies, history and passwords are never included.
  browserCache: {
    safety: 'safe',
    containers: [
      ...chromium('Google/Chrome'),
      ...chromium('Microsoft/Edge'),
      ...chromium('BraveSoftware/Brave-Browser'),
      { base: 'localAppData', path: 'Mozilla/Firefox/Profiles/*/cache2' },
    ] as ContainerLocation[],
    minAgeHours: 0,
  },
  // Caches and crash reports apps rebuild or no longer need.
  appCache: {
    safety: 'safe',
    containers: [
      { base: 'localAppData', path: 'npm-cache' },
      // Older npm versions keep their cache under Roaming.
      { base: 'roamingAppData', path: 'npm-cache' },
      { base: 'localAppData', path: 'Yarn/Cache' },
      { base: 'localAppData', path: 'pip/cache' },
      { base: 'localAppData', path: 'CrashDumps' },
      { base: 'localAppData', path: 'D3DSCache' },
      { base: 'localAppData', path: 'NVIDIA/DXCache' },
      { base: 'localAppData', path: 'NVIDIA/GLCache' },
      { base: 'localAppData', path: 'AMD/DxCache' },
      { base: 'localAppData', path: 'Microsoft/Windows/INetCache' },
    ] as ContainerLocation[],
    minAgeHours: 0,
  },
  // Setup files and archives that usually aren't needed once used.
  installers: {
    safety: 'review',
    bases: ['downloads', 'desktop'] as LocationBase[],
    groups: ['installers', 'archives', 'diskImages'] as FileTypeGroup[],
    minAgeDays: 7,
  },
  // Downloads not opened or changed for a while (age from Settings › Scanning).
  oldDownloads: { safety: 'review', bases: ['downloads'] as LocationBase[] },
  // Anything over the large-file size (from Settings › Scanning).
  largeFiles: { safety: 'review' },
  // Shown for information only: emptying is done in Windows.
  recycleBin: { safety: 'protected' },
} as const;

// File types, by extension (lowercase, with the dot). Anything else is "other".
export const FILE_TYPE_GROUPS = {
  video: ['.mp4', '.mkv', '.mov', '.avi', '.wmv', '.webm', '.m4v', '.flv', '.mpg', '.mpeg'],
  images: [
    '.jpg',
    '.jpeg',
    '.png',
    '.gif',
    '.bmp',
    '.tif',
    '.tiff',
    '.heic',
    '.raw',
    '.psd',
    '.webp',
  ],
  audio: ['.mp3', '.wav', '.flac', '.aac', '.m4a', '.ogg', '.wma'],
  installers: ['.exe', '.msi', '.msix', '.appx', '.msp'],
  archives: ['.zip', '.7z', '.rar', '.tar', '.gz', '.tgz', '.bz2', '.xz'],
  diskImages: ['.iso', '.img', '.vhd', '.vhdx', '.vmdk', '.dmg'],
  documents: ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.csv', '.odt'],
} as const;
export type FileTypeGroup = keyof typeof FILE_TYPE_GROUPS | 'other';

export const PATH_GUARD = {
  // Environment variables naming system locations. Anything inside them is never touched,
  // and neither is any folder that contains one of them.
  protectedEnvVars: [
    'SystemRoot',
    'windir',
    'ProgramFiles',
    'ProgramFiles(x86)',
    'ProgramW6432',
    'ProgramData',
    'CommonProgramFiles',
    'CommonProgramFiles(x86)',
    'CommonProgramW6432',
    'PUBLIC',
  ],

  // Folders directly under the system drive that are always protected, even if the
  // environment variables above are missing or point somewhere else.
  protectedDriveFolders: [
    'Windows',
    'Program Files',
    'Program Files (x86)',
    'ProgramData',
    '$Recycle.Bin',
    '$WinREAgent',
    'System Volume Information',
    'Recovery',
    'Boot',
    'EFI',
    'Config.Msi',
    'Documents and Settings',
    'PerfLogs',
  ],

  // Inside the user's own profile: credentials, encryption keys, the Start menu and app
  // packages. Relative to the profile folder.
  protectedProfilePaths: [
    'AppData/Roaming/Microsoft/Credentials',
    'AppData/Local/Microsoft/Credentials',
    'AppData/Roaming/Microsoft/Protect',
    'AppData/Roaming/Microsoft/Crypto',
    'AppData/Roaming/Microsoft/SystemCertificates',
    'AppData/Local/Microsoft/Vault',
    'AppData/Roaming/Microsoft/Windows/Start Menu',
    'AppData/Local/Microsoft/WindowsApps',
    'AppData/Local/Packages',
  ],

  // File or folder names that are protected wherever they appear (case-insensitive).
  // Browser credentials, Windows registry hives, version control, keys and wallets.
  protectedNames: [
    'login data',
    'login data for account',
    'cookies',
    'web data',
    'local state',
    'bookmarks',
    'key3.db',
    'key4.db',
    'logins.json',
    'cert9.db',
    'cookies.sqlite',
    'pagefile.sys',
    'hiberfil.sys',
    'swapfile.sys',
    'desktop.ini',
    '.git',
    '.ssh',
    '.gnupg',
    '.aws',
    'wallet.dat',
    'keystore',
  ],

  // Name prefixes protected wherever they appear (registry hives and their logs).
  protectedNamePrefixes: ['ntuser.dat', 'usrclass.dat'],

  // Extensions of secrets that must never be cleaned up, however large or old.
  protectedExtensions: ['.kdbx', '.kdb', '.pem', '.key', '.pfx', '.p12', '.ppk', '.ovpn'],
} as const;
