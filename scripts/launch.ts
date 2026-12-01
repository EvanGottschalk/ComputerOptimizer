/**
 * ComputerOptimizer launcher.
 *
 *   npm start          → build if the code changed since the last build, start the production
 *                        server on APP_HOST:APP_PORT, then open the browser.
 *   npm run dev        → start `next dev` (hot reload) on the same host/port, then open the browser.
 *
 * Flags (see LAUNCHER.flags in config/app_config.ts): --dev, --rebuild, --no-open.
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import open from 'open';
import {
  APP_DATA_FOLDER_NAME,
  APP_HOST,
  APP_PORT,
  APP_URL,
  DATA_DIR_ENV,
  DATA_FILES,
  LAUNCHER,
  PROTECTED_PIDS_ENV,
  SESSION_TOKEN_BYTES,
  SESSION_TOKEN_ENV,
} from '../config/app_config';
import { LAUNCHER_TEXT } from '../config/ui_text';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NEXT_BIN = createRequire(import.meta.url).resolve('next/dist/bin/next');

const args = new Set(process.argv.slice(2));
const isDev = args.has(LAUNCHER.flags.dev);
const forceRebuild = args.has(LAUNCHER.flags.rebuild);
/**
 * Settings › General › "Open the browser when the app starts". Read straight from
 * settings.json (the server isn't running yet); anything unreadable means the default.
 */
function savedAutoOpen(): boolean {
  const dataDir = process.env[DATA_DIR_ENV]?.trim()
    ? path.resolve(process.env[DATA_DIR_ENV]!)
    : path.join(
        process.env.APPDATA ?? path.join(os.homedir(), 'AppData', 'Roaming'),
        APP_DATA_FOLDER_NAME,
      );
  try {
    const saved = JSON.parse(readFileSync(path.join(dataDir, DATA_FILES.settings), 'utf8'));
    const value = saved?.general?.autoOpenBrowser;
    return typeof value === 'boolean' ? value : LAUNCHER.autoOpenBrowser;
  } catch {
    return LAUNCHER.autoOpenBrowser;
  }
}

const shouldOpen = savedAutoOpen() && !args.has(LAUNCHER.flags.noOpen);

/** Newest modification time (ms) of any file under `target`, skipping ignored folders. */
function newestMtime(target: string): number {
  if (!existsSync(target)) return 0;
  const stat = statSync(target);
  if (!stat.isDirectory()) return stat.mtimeMs;
  let newest = stat.mtimeMs;
  for (const entry of readdirSync(target, { withFileTypes: true })) {
    if ((LAUNCHER.buildInputsIgnore as readonly string[]).includes(entry.name)) continue;
    newest = Math.max(newest, newestMtime(path.join(target, entry.name)));
  }
  return newest;
}

function buildIsStale(): boolean {
  const buildId = path.join(ROOT, LAUNCHER.buildIdPath);
  if (forceRebuild || !existsSync(buildId)) return true;
  const builtAt = statSync(buildId).mtimeMs;
  return LAUNCHER.buildInputs.some((p) => newestMtime(path.join(ROOT, p)) > builtAt);
}

// A fresh secret for this launch only. The UI must send it on every change; other programs
// and websites can't know it.
const SESSION_TOKEN = randomBytes(SESSION_TOKEN_BYTES).toString('base64url');

function runNext(nextArgs: string[]) {
  return spawn(process.execPath, [NEXT_BIN, ...nextArgs], {
    cwd: ROOT,
    stdio: 'inherit',
    env: {
      ...process.env,
      [SESSION_TOKEN_ENV]: SESSION_TOKEN,
      UV_THREADPOOL_SIZE: String(LAUNCHER.fileThreads),
      // This launcher and the tsx process that started it: never offered for "End task".
      [PROTECTED_PIDS_ENV]: `${process.pid},${process.ppid}`,
    },
  });
}

/** True if something already accepts connections on APP_HOST:APP_PORT. */
function somethingIsListening(): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ host: APP_HOST, port: APP_PORT });
    socket.setTimeout(LAUNCHER.portProbeTimeoutMs);
    socket.once('connect', () => (socket.destroy(), resolve(true)));
    socket.once('timeout', () => (socket.destroy(), resolve(false)));
    socket.once('error', () => resolve(false));
  });
}

/** True if we could bind APP_HOST:APP_PORT ourselves. */
function canBind(): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(false));
    probe.once('listening', () => probe.close(() => resolve(true)));
    probe.listen(APP_PORT, APP_HOST);
  });
}

/**
 * Both checks are needed: on Windows another program listening on 0.0.0.0:<port> does NOT stop
 * us binding 127.0.0.1:<port>, but it would make the app reachable from the network through
 * that other program and cause confusing results, so we treat it as "in use".
 */
async function portIsFree(): Promise<boolean> {
  return !(await somethingIsListening()) && (await canBind());
}

async function waitUntilReady(): Promise<boolean> {
  const deadline = Date.now() + LAUNCHER.readyTimeoutMs;
  while (Date.now() < deadline) {
    try {
      await fetch(APP_URL);
      return true;
    } catch {
      await new Promise((r) => setTimeout(r, LAUNCHER.readyPollIntervalMs));
    }
  }
  return false;
}

async function main() {
  if (!(await portIsFree())) {
    console.error(LAUNCHER_TEXT.portInUse(APP_PORT));
    process.exit(1);
  }

  if (!isDev && buildIsStale()) {
    console.log(LAUNCHER_TEXT.building);
    const code = await new Promise<number | null>((resolve) =>
      runNext(['build']).on('exit', resolve),
    );
    if (code !== 0) {
      console.error(LAUNCHER_TEXT.buildFailed);
      process.exit(code ?? 1);
    }
  }

  console.log(LAUNCHER_TEXT.starting(APP_URL));
  const server = runNext([isDev ? 'dev' : 'start', '-H', APP_HOST, '-p', String(APP_PORT)]);
  server.on('exit', (code) => process.exit(code ?? 0));
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => server.kill(signal));
  }

  if (!(await waitUntilReady())) {
    console.error(LAUNCHER_TEXT.timeout);
    server.kill();
    process.exit(1);
  }
  console.log(LAUNCHER_TEXT.ready(APP_URL));

  if (shouldOpen) {
    try {
      await open(APP_URL);
    } catch {
      console.warn(LAUNCHER_TEXT.openFailed(APP_URL));
    }
  }
}

void main();
