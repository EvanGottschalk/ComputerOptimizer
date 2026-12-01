/**
 * THE gate for every change to the file system. Nothing may be moved to the Recycle Bin
 * unless `assertMutable()` approves it first. Rules come from config/cleanup_config.ts.
 *
 * Two layers:
 *   checkPath()      pure string rules on the normalized path (no disk access)
 *   assertMutable()  checkPath() + disk checks: the item exists, is not itself a link, and
 *                    no folder on the way to it is a junction / symlink / short-name alias.
 *
 * All comparisons are case-insensitive, as Windows paths are.
 */
import { lstat as fsLstat, realpath as fsRealpath } from 'node:fs/promises';
import path from 'node:path';
import { PATH_GUARD } from '@config/cleanup_config';
import type { GUARD_REASON_TEXT } from '@config/ui_text';

const win = path.win32;

export type GuardReason = keyof typeof GUARD_REASON_TEXT;

export type GuardResult = { ok: true; path: string } | { ok: false; reason: GuardReason };

/** Locations that are protected on this machine (absolute Windows paths). */
export interface SystemLocations {
  /** Windows, Program Files, ProgramData, ... Inside = blocked; containing one = blocked. */
  protectedRoots: string[];
  /** The current user's profile folder. Itself blocked; its contents may be allowed. */
  userProfile: string;
  /** The folder holding all profiles (C:\Users). Other users' profiles are blocked. */
  usersRoot: string;
  /** Protected folders inside the profile (credentials, Start menu, ...). */
  profileProtected: string[];
  /** ComputerOptimizer's own install folder and data folder. */
  appLocations: string[];
}

export interface GuardContext {
  system: SystemLocations;
  /** A path must be strictly inside one of these (the scan roots / known cache folders). */
  allowedRoots: readonly string[];
  /** Folders the user protected in Settings. */
  userProtected: readonly string[];
}

/** File-system calls the guard needs; injectable for tests. */
export interface GuardFs {
  lstat: (p: string) => Promise<{ isSymbolicLink(): boolean }>;
  realpath: (p: string) => Promise<string>;
}

const nodeFs: GuardFs = { lstat: fsLstat, realpath: (p) => fsRealpath(p) };

const DRIVE_ROOT = /^[a-z]:\\$/i;
const DRIVE_ABSOLUTE = /^[a-z]:\\/i;

/**
 * Normalizes to a canonical lowercase absolute Windows path without a trailing separator
 * (except for a drive root, "c:\"). Returns a reason instead when the input is unusable.
 */
export function normalizeWindowsPath(
  input: string,
): { ok: true; path: string } | { ok: false; reason: GuardReason } {
  if (typeof input !== 'string' || input.trim() === '' || input.includes('\0')) {
    return { ok: false, reason: 'invalid-path' };
  }
  const slashed = input.replace(/\//g, '\\');
  // \\server\share, \\?\..., \\.\device
  if (slashed.startsWith('\\\\')) return { ok: false, reason: 'network-path' };
  if (!DRIVE_ABSOLUTE.test(slashed)) return { ok: false, reason: 'not-absolute' };

  const segments = slashed
    .slice(3)
    .split('\\')
    .filter((s) => s !== '' && s !== '.');
  for (const segment of segments) {
    // A colon after the drive letter is an alternate data stream ("file.txt:hidden").
    // Windows silently strips trailing dots/spaces, so "Windows." would alias "Windows".
    if (segment !== '..' && (segment.includes(':') || /[. ]$/.test(segment))) {
      return { ok: false, reason: 'invalid-path' };
    }
  }

  const resolved = win.resolve(slashed).toLowerCase();
  const trimmed = DRIVE_ROOT.test(resolved) ? resolved : resolved.replace(/\\+$/, '');
  return { ok: true, path: trimmed };
}

/** Lowercase normalized form of a trusted path from config / the environment (or null). */
function norm(p: string): string | null {
  const n = normalizeWindowsPath(p);
  return n.ok ? n.path : null;
}

/** True if `child` is the same as or inside `parent` (both normalized). */
export function isSameOrInside(child: string, parent: string): boolean {
  if (child === parent) return true;
  const prefix = parent.endsWith('\\') ? parent : parent + '\\';
  return child.startsWith(prefix);
}

function isStrictlyInside(child: string, parent: string): boolean {
  return child !== parent && isSameOrInside(child, parent);
}

/** Inside a protected folder, or a folder that contains it. */
function touches(p: string, protectedPath: string): boolean {
  return isSameOrInside(p, protectedPath) || isSameOrInside(protectedPath, p);
}

function normalizeAll(paths: readonly string[]): string[] {
  return paths.map(norm).filter((p): p is string => p !== null);
}

const PROTECTED_NAMES = new Set<string>(PATH_GUARD.protectedNames);

/** Pure string rules. `input` may be any user- or scanner-supplied path. */
export function checkPath(input: string, ctx: GuardContext): GuardResult {
  const n = normalizeWindowsPath(input);
  if (!n.ok) return n;
  const p = n.path;

  if (DRIVE_ROOT.test(p)) return { ok: false, reason: 'drive-root' };

  const segments = p.slice(3).split('\\');
  for (const segment of segments) {
    if (PROTECTED_NAMES.has(segment)) return { ok: false, reason: 'protected-name' };
    if (PATH_GUARD.protectedNamePrefixes.some((prefix) => segment.startsWith(prefix))) {
      return { ok: false, reason: 'protected-name' };
    }
  }
  const ext = win.extname(p);
  if ((PATH_GUARD.protectedExtensions as readonly string[]).includes(ext)) {
    return { ok: false, reason: 'protected-extension' };
  }

  const sys = ctx.system;
  for (const root of normalizeAll(sys.protectedRoots)) {
    if (isSameOrInside(p, root)) return { ok: false, reason: 'system-location' };
  }

  const profile = norm(sys.userProfile);
  const usersRoot = norm(sys.usersRoot);
  if (profile && p === profile) return { ok: false, reason: 'profile-root' };
  if (usersRoot && p === usersRoot) return { ok: false, reason: 'profile-root' };
  if (usersRoot && isStrictlyInside(p, usersRoot) && !(profile && isStrictlyInside(p, profile))) {
    return { ok: false, reason: 'other-user' };
  }
  for (const protectedPath of normalizeAll(sys.profileProtected)) {
    if (isSameOrInside(p, protectedPath)) return { ok: false, reason: 'system-location' };
  }

  // Anything that would sweep up a protected location along with it.
  const everyProtected = [
    ...normalizeAll(sys.protectedRoots),
    ...normalizeAll(sys.profileProtected),
    ...(profile ? [profile] : []),
  ];
  if (everyProtected.some((prot) => isStrictlyInside(prot, p))) {
    return { ok: false, reason: 'contains-protected' };
  }

  for (const appPath of normalizeAll(sys.appLocations)) {
    if (touches(p, appPath)) return { ok: false, reason: 'app-location' };
  }

  for (const folder of normalizeAll(ctx.userProtected)) {
    if (touches(p, folder)) return { ok: false, reason: 'user-protected' };
  }

  const allowed = normalizeAll(ctx.allowedRoots);
  if (!allowed.some((root) => isStrictlyInside(p, root))) {
    return { ok: false, reason: 'outside-allowed' };
  }

  return { ok: true, path: p };
}

function errorCode(error: unknown): string | undefined {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : undefined;
}

/**
 * Full check before a change: the string rules, then the disk. Returns the path in its
 * original casing (as given) when approved, because that is what Windows APIs receive.
 */
export async function assertMutable(
  input: string,
  ctx: GuardContext,
  fs: GuardFs = nodeFs,
): Promise<GuardResult> {
  const rules = checkPath(input, ctx);
  if (!rules.ok) return rules;

  const original = win.resolve(input.replace(/\//g, '\\'));
  try {
    const stats = await fs.lstat(original);
    if (stats.isSymbolicLink()) return { ok: false, reason: 'link' };
  } catch (error) {
    return { ok: false, reason: errorCode(error) === 'ENOENT' ? 'not-found' : 'unreadable' };
  }

  let real: string;
  try {
    real = await fs.realpath(original);
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  // A junction / symlink in a parent folder, or an 8.3 short name, makes the real location
  // differ from the one that was checked. Refuse rather than guess.
  // Because the two must match, the string rules above also hold for the real location.
  if (norm(real) !== rules.path) return { ok: false, reason: 'link' };

  return { ok: true, path: original };
}
