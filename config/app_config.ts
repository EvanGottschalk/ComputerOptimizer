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

// Header that carries the per-launch session token on mutating API calls (Phase 2).
export const SESSION_TOKEN_HEADER = 'X-CO-Token';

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
  portProbeTimeoutMs: 1_000, // Max wait when checking whether another program owns the port.
  readyPollIntervalMs: 250, // How often to ping the server while waiting for it to start.
  readyTimeoutMs: 60_000, // Give up waiting for the server after this long.
} as const;
