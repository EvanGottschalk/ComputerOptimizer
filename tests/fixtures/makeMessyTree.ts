/**
 * Builds a fake "messy Windows computer" inside a throw-away temp folder, so scanning and
 * cleanup code is NEVER developed or tested against real user files.
 *
 * The layout mirrors real Windows locations (Windows, Program Files, Users/<name>/AppData/...)
 * relative to the fixture root. Every file is tagged with the safety rating the app is expected
 * to give it, which the Phase 3 detector tests assert against.
 *
 *   const tree = await makeMessyTree();
 *   // ... scan tree.root ...
 *   await tree.cleanup();
 */
import { mkdir, mkdtemp, open, rm, symlink, unlink, utimes } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

/** What the app should eventually decide about each file. */
export type ExpectedSafety =
  | 'safe' // Regenerable cache / temp: offered for cleanup, pre-selected.
  | 'review' // User data that may be unneeded: offered, never pre-selected.
  | 'protected' // System / credential / admin-only: never offered for deletion.
  | 'ignored'; // Normal file the app should not suggest at all.

export type FixtureKind =
  | 'system'
  | 'program'
  | 'temp-old'
  | 'temp-recent'
  | 'browser-cache'
  | 'browser-credentials'
  | 'app-cache'
  | 'crash-dump'
  | 'installer'
  | 'archive'
  | 'disk-image'
  | 'old-download'
  | 'recent-download'
  | 'large-file'
  | 'document';

export interface FixtureFile {
  /** Path relative to the fixture root, using forward slashes. */
  rel: string;
  /** Absolute path on disk. */
  abs: string;
  bytes: number;
  ageDays: number;
  kind: FixtureKind;
  expected: ExpectedSafety;
}

export interface MessyTree {
  root: string;
  /** The fake user profile folder (root/Users/TestUser). */
  userProfile: string;
  files: FixtureFile[];
  totalBytes: number;
  /** Absolute path of the junction pointing at the fake Windows folder, if created. */
  junction: string | null;
  cleanup: () => Promise<void>;
}

export interface MakeMessyTreeOptions {
  /** Size used for "small" files. Default 4 KiB. */
  smallBytes?: number;
  /** Size used for "large" files. Default 8 MiB (kept small so tests stay fast). */
  largeBytes?: number;
  /** Create a junction inside the profile pointing at the fake Windows folder. Default true. */
  withJunction?: boolean;
  /**
   * Folder to create the fixture in. Default: the system temp folder. Note that on Windows
   * that is inside AppData, where the app treats non-cache files as app-owned (Protected).
   */
  parentDir?: string;
}

const FIXTURE_PREFIX = 'co-fixture-';
const USER = 'Users/TestUser';
const LOCAL = `${USER}/AppData/Local`;
const DAY_MS = 24 * 60 * 60 * 1000;

type Spec = Omit<FixtureFile, 'abs' | 'bytes'> & { size: 'small' | 'large' };

// One file per line reads as a table; keep Prettier from exploding it.
// prettier-ignore
const SPECS: Spec[] = [
  // System + program locations: always protected.
  { rel: 'Windows/System32/drivers/etc/hosts', size: 'small', ageDays: 300, kind: 'system', expected: 'protected' },
  { rel: 'Windows/Temp/admin-only.tmp', size: 'small', ageDays: 30, kind: 'system', expected: 'protected' },
  { rel: 'Program Files/ExampleApp/app.exe', size: 'small', ageDays: 200, kind: 'program', expected: 'protected' },
  { rel: 'ProgramData/ExampleApp/config.json', size: 'small', ageDays: 200, kind: 'program', expected: 'protected' },

  // User temp: old = safe, very recent = left alone (may be in use).
  { rel: `${LOCAL}/Temp/old-session-1.tmp`, size: 'small', ageDays: 10, kind: 'temp-old', expected: 'safe' },
  { rel: `${LOCAL}/Temp/sub/old-session-2.log`, size: 'small', ageDays: 45, kind: 'temp-old', expected: 'safe' },
  { rel: `${LOCAL}/Temp/in-use-now.tmp`, size: 'small', ageDays: 0, kind: 'temp-recent', expected: 'ignored' },

  // Browser caches are safe; credentials/cookies are never touched.
  { rel: `${LOCAL}/Google/Chrome/User Data/Default/Cache/Cache_Data/f_000001`, size: 'small', ageDays: 3, kind: 'browser-cache', expected: 'safe' },
  { rel: `${LOCAL}/Google/Chrome/User Data/Default/Code Cache/js/index`, size: 'small', ageDays: 3, kind: 'browser-cache', expected: 'safe' },
  { rel: `${LOCAL}/Google/Chrome/User Data/Default/Network/Cookies`, size: 'small', ageDays: 1, kind: 'browser-credentials', expected: 'protected' },
  { rel: `${LOCAL}/Google/Chrome/User Data/Default/Login Data`, size: 'small', ageDays: 1, kind: 'browser-credentials', expected: 'protected' },
  { rel: `${LOCAL}/Microsoft/Edge/User Data/Default/Cache/Cache_Data/f_000001`, size: 'small', ageDays: 5, kind: 'browser-cache', expected: 'safe' },

  // Known app caches.
  { rel: `${LOCAL}/npm-cache/_cacache/content-v2/sha512/ab/cdef`, size: 'small', ageDays: 60, kind: 'app-cache', expected: 'safe' },
  { rel: `${LOCAL}/CrashDumps/ExampleApp.exe.1234.dmp`, size: 'small', ageDays: 90, kind: 'crash-dump', expected: 'safe' },

  // Downloads / Desktop clutter: review.
  { rel: `${USER}/Downloads/ExampleSetup-1.2.exe`, size: 'small', ageDays: 200, kind: 'installer', expected: 'review' },
  { rel: `${USER}/Desktop/OtherTool.msi`, size: 'small', ageDays: 120, kind: 'installer', expected: 'review' },
  { rel: `${USER}/Downloads/photos-backup.zip`, size: 'small', ageDays: 150, kind: 'archive', expected: 'review' },
  { rel: `${USER}/Downloads/linux-distro.iso`, size: 'large', ageDays: 400, kind: 'disk-image', expected: 'review' },
  { rel: `${USER}/Downloads/old-report.pdf`, size: 'small', ageDays: 400, kind: 'old-download', expected: 'review' },
  { rel: `${USER}/Downloads/new-invoice.pdf`, size: 'small', ageDays: 1, kind: 'recent-download', expected: 'ignored' },

  // Large user files: review.
  { rel: `${USER}/Videos/screen-recording.mp4`, size: 'large', ageDays: 500, kind: 'large-file', expected: 'review' },
  { rel: `${USER}/Documents/big-project/dataset.bin`, size: 'large', ageDays: 20, kind: 'large-file', expected: 'review' },

  // Ordinary documents: nothing to suggest.
  { rel: `${USER}/Documents/notes.txt`, size: 'small', ageDays: 2, kind: 'document', expected: 'ignored' },
];

export async function makeMessyTree(options: MakeMessyTreeOptions = {}): Promise<MessyTree> {
  const smallBytes = options.smallBytes ?? 4 * 1024;
  const largeBytes = options.largeBytes ?? 8 * 1024 * 1024;
  const withJunction = options.withJunction ?? true;

  const parentDir = path.resolve(options.parentDir ?? os.tmpdir());
  const root = await mkdtemp(path.join(parentDir, FIXTURE_PREFIX));
  const now = Date.now();
  const files: FixtureFile[] = [];

  for (const spec of SPECS) {
    const abs = path.join(root, ...spec.rel.split('/'));
    const bytes = spec.size === 'large' ? largeBytes : smallBytes;
    await mkdir(path.dirname(abs), { recursive: true });
    const handle = await open(abs, 'w');
    await handle.truncate(bytes); // Sets the size without writing data: fast.
    await handle.close();
    const when = new Date(now - spec.ageDays * DAY_MS);
    await utimes(abs, when, when);
    files.push({
      rel: spec.rel,
      ageDays: spec.ageDays,
      kind: spec.kind,
      expected: spec.expected,
      abs,
      bytes,
    });
  }

  // A junction/symlink back into the fake Windows folder: scanners must NOT follow it.
  let junction: string | null = null;
  if (withJunction) {
    const linkPath = path.join(root, ...USER.split('/'), 'LinkToWindows');
    try {
      await symlink(path.join(root, 'Windows'), linkPath, 'junction');
      junction = linkPath;
    } catch {
      junction = null; // Platform does not allow it; tests should check for null.
    }
  }

  const cleanup = async () => {
    // Safety: only ever delete our own temp fixture folder.
    const expectedParent = parentDir;
    if (
      path.dirname(path.resolve(root)) !== expectedParent ||
      !path.basename(root).startsWith(FIXTURE_PREFIX)
    ) {
      throw new Error(`Refusing to remove unexpected fixture path: ${root}`);
    }
    // Remove the link itself first so recursive removal never walks through it.
    if (junction) await unlink(junction).catch(() => undefined);
    await rm(root, { recursive: true, force: true });
  };

  return {
    root,
    userProfile: path.join(root, ...USER.split('/')),
    files,
    totalBytes: files.reduce((sum, f) => sum + f.bytes, 0),
    junction,
    cleanup,
  };
}
