// Cleanup safety rules. The pathGuard (src/server/safety/pathGuard.ts) enforces these before
// ANY file is moved to the Recycle Bin. Paths use forward slashes here; the guard converts them.
// Phase 3 adds the category definitions (temp, browser caches, ...) to this file.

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
