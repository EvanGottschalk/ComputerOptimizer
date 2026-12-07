// Core runtime configuration for the local ComputerOptimizer server.
// Consumed by scripts/launch.ts (npm start / npm run dev), next.config.ts,
// playwright.config.ts, and (from Phase 2) the server security middleware.

// App identity.
export const APP_NAME = 'ComputerOptimizer';
export const APP_VERSION = '0.1.0'; // Keep in sync with package.json "version".

// Network. The server binds to loopback ONLY so nothing on the network can reach it.
export const APP_HOST = '127.0.0.1';
// Deliberately NOT 3000: that is every Next.js dev server's default, and this app is meant to
// run alongside other local projects.
export const APP_PORT = 4710;
export const APP_URL = `http://${APP_HOST}:${APP_PORT}`;

// Hostnames the server will accept in the Host / Origin headers (anti DNS-rebinding).
// Enforced by the security middleware from Phase 2; also used for Next's allowedDevOrigins.
export const ALLOWED_HOSTNAMES = ['127.0.0.1', 'localhost'] as const;

// Name of the per-user data folder, created under %APPDATA% on Windows.
// Holds settings.json and activity.jsonl (Phase 2).
export const APP_DATA_FOLDER_NAME = 'ComputerOptimizer';

// Header that carries the per-launch session token on mutating API calls.
export const SESSION_TOKEN_HEADER = 'X-CO-Token';

// The launcher generates a fresh random token on every launch and hands it to the server
// through this environment variable. It is NOT a .env value: it changes every run.
export const SESSION_TOKEN_ENV = 'CO_SESSION_TOKEN';
export const SESSION_TOKEN_BYTES = 32;
// <meta name="…"> that carries the token into the page so the browser UI can send it back.
export const SESSION_TOKEN_META = 'co-session-token';

// The launcher lists its own process ids here, so the Processes screen never offers to end
// the app itself. Set automatically; NOT a .env value.
export const PROTECTED_PIDS_ENV = 'CO_PROTECTED_PIDS';

// Optional override for the data folder (settings + activity log). Used by tests so they
// never touch the real %APPDATA%. Documented in .env.example.
export const DATA_DIR_ENV = 'CO_DATA_DIR';

// Files inside the data folder.
export const DATA_FILES = {
  settings: 'settings.json',
  activity: 'activity.jsonl',
} as const;

// Saving settings: retries when Windows briefly locks the file (antivirus, indexing).
export const DATA_WRITE = {
  renameAttempts: 5,
  renameDelayMs: 40,
} as const;

// Security checks applied by src/proxy.ts to every request.
export const SECURITY = {
  // Methods that never change anything and so don't need the session token.
  safeMethods: ['GET', 'HEAD', 'OPTIONS'],
  // URL scheme the UI is served on (used to build the allowed Origin values).
  scheme: 'http',
  // Sec-Fetch-Site values the server accepts. 'none' = typed in the address bar / bookmark.
  allowedFetchSites: ['same-origin', 'none'],
  // Prefix of the JSON API.
  apiPrefix: '/api/',
} as const;

// Response headers on every page and API answer (next.config.ts).
export const SECURITY_HEADERS = [
  // Never shown inside another site's frame (stops "clickjacking" onto Move / End task buttons).
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
  // Browsers must not guess file types, and links out never reveal the app's address.
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  // The app never needs these browser features.
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
] as const;

// API routes the UI calls (src/app/api/*).
export const API_ROUTES = {
  health: '/api/health',
  drives: '/api/drives',
  recycleBin: '/api/recycle-bin',
  settings: '/api/settings',
  settingsReset: '/api/settings/reset',
  about: '/api/about',
  activity: '/api/activity',
  // Scans: GET = latest scan, POST = start one.
  scan: '/api/scan',
  scanById: (id: string) => `/api/scan/${id}`,
  scanEvents: (id: string) => `/api/scan/${id}/events`,
  scanTree: (id: string, nodeId: number | null) =>
    `/api/scan/${id}/tree${nodeId === null ? '' : `?node=${nodeId}`}`,
  scanFiles: (id: string) => `/api/scan/${id}/files`,
  scanSuggestions: (id: string) => `/api/scan/${id}/suggestions`,
  scanClean: (id: string) => `/api/scan/${id}/clean`,
  // Speed up.
  snapshot: '/api/system/snapshot',
  processes: '/api/processes',
  processEnd: (pid: number) => `/api/processes/${pid}/end`,
  // Ends every process of one program (a grouped line on the Processes screen).
  processEndGroup: '/api/processes/end-group',
  startup: '/api/startup',
  startupToggle: (id: string) => `/api/startup/${id}/toggle`,
  power: '/api/power',
  recommendations: '/api/speedup/recommendations',
  activityUndo: (id: string) => `/api/activity/${id}/undo`,
} as const;

// Limits on what a scan request may ask for.
export const SCAN_REQUEST = {
  maxRoots: 10,
  maxItemsPerClean: 50_000,
} as const;

// Reading Windows system information (src/server/platform).
export const PLATFORM = {
  // Fixed PowerShell scripts, relative to the project root (process.cwd()).
  scriptsDir: 'src/server/platform/scripts',
  // Executables are called by absolute path under %SystemRoot% so PATH can't redirect them.
  powershellRelPath: 'System32/WindowsPowerShell/v1.0/powershell.exe',
  powercfgRelPath: 'System32/powercfg.exe',
  defaultSystemRoot: 'C:\\Windows',
  scriptTimeoutMs: 20_000,
  maxOutputBytes: 8 * 1024 * 1024,
  // Short server-side cache so a burst of page loads doesn't start a burst of PowerShells.
  cacheMs: {
    drives: 5_000,
    knownFolders: 60_000,
    recycleBin: 5_000,
  },
} as const;

// Activity log reading.
export const ACTIVITY = {
  defaultPageSize: 50,
  maxPageSize: 500,
} as const;

// Launcher behaviour (scripts/launch.ts).
export const LAUNCHER = {
  // Open the default browser once the server is ready. The Settings page will override
  // this per user from Phase 5; until then this default applies.
  autoOpenBrowser: true,
  // CLI flags understood by scripts/launch.ts.
  flags: {
    dev: '--dev', // Run `next dev` (hot reload) instead of a production build.
    rebuild: '--rebuild', // Force `next build` even if the existing build looks fresh.
    noOpen: '--no-open', // Do not open the browser.
  },
  // File written by `next build`; its mtime marks when the last build happened.
  buildIdPath: '.next/BUILD_ID',
  // If anything under these paths is newer than the last build, `npm start` rebuilds first.
  buildInputs: [
    'src',
    'config',
    'public',
    'package.json',
    'next.config.ts',
    'tsconfig.json',
    'postcss.config.mjs',
  ],
  // Folders never walked when checking build freshness.
  buildInputsIgnore: ['node_modules', '.next'],
  // Threads Node uses for file-system work (UV_THREADPOOL_SIZE, default 4). Scans read file
  // details in parallel, so more threads make them much faster on SSDs.
  fileThreads: 16,
  portProbeTimeoutMs: 1_000, // Max wait when checking whether another program owns the port.
  readyPollIntervalMs: 250, // How often to ping the server while waiting for it to start.
  readyTimeoutMs: 60_000, // Give up waiting for the server after this long.
} as const;
