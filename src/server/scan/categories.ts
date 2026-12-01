/**
 * Turns a scan into cleanup suggestions (the Overview category cards) and the Large files
 * list. Rules and locations come from config/cleanup_config.ts.
 *
 * Every suggestion is checked with the pathGuard's string rules first; anything it would
 * refuse is never suggested, and shows as Protected in the Large files list.
 */
import path from 'node:path';
import {
  CLEANUP_CATEGORIES,
  FILE_TYPE_GROUPS,
  type CategoryId,
  type FileTypeGroup,
  type LocationBase,
} from '@config/cleanup_config';
import type { Safety } from '@config/safety';
import { checkPath, isSameOrInside, type GuardContext } from '@/server/safety/pathGuard';
import { filePath, nodePath, type DirNode, type FileEntry } from './tree';
import type { WalkResult } from './walker';

const win = path.win32;
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

export type ScanLocations = Record<LocationBase, string>;

export interface DetectSettings {
  largeFileThresholdBytes: number;
  oldDownloadDays: number;
}

export interface CleanupItem {
  id: string;
  path: string;
  name: string;
  kind: 'file' | 'folder';
  bytes: number;
  files: number;
  usedMs: number;
  category: CategoryId;
  safety: Extract<Safety, 'safe' | 'review'>;
  /** Back-references so a cleanup can update the tree. */
  node: DirNode | null;
  file: FileEntry | null;
}

export interface CategoryResult {
  id: Exclude<CategoryId, 'recycleBin'>;
  safety: Safety;
  bytes: number;
  items: CleanupItem[];
}

export interface LargeFileRow {
  id: string;
  path: string;
  name: string;
  folder: string;
  bytes: number;
  usedMs: number;
  mtimeMs: number;
  group: FileTypeGroup;
  safety: Safety;
  file: FileEntry;
}

export function fileTypeGroup(name: string): FileTypeGroup {
  const ext = win.extname(name).toLowerCase();
  for (const [group, exts] of Object.entries(FILE_TYPE_GROUPS)) {
    if ((exts as readonly string[]).includes(ext)) return group as FileTypeGroup;
  }
  return 'other';
}

type CompiledContainer = { category: 'temp' | 'browserCache' | 'appCache'; segments: string[] };

const CONTAINER_CATEGORIES = ['temp', 'browserCache', 'appCache'] as const;

function segmentsOf(p: string): string[] {
  return win.resolve(p).toLowerCase().split('\\').filter(Boolean);
}

/** Matches a lowercase path against container patterns (`*` = any one folder name). */
function matchContainer(lowerPath: string, compiled: CompiledContainer[]) {
  const segs = lowerPath.split('\\').filter(Boolean);
  for (const c of compiled) {
    if (c.segments.length !== segs.length) continue;
    if (c.segments.every((s, i) => s === '*' || s === segs[i])) return c.category;
  }
  return null;
}

export interface Detector {
  keepAllFiles: (lowerPath: string) => boolean;
  onFile: (file: FileEntry, lowerPath: string) => void;
  finish: (walk: WalkResult) => { categories: CategoryResult[]; largeFiles: LargeFileRow[] };
}

export function createDetector(
  locations: ScanLocations,
  settings: DetectSettings,
  guard: GuardContext,
  now: number = Date.now(),
): Detector {
  const compiled: CompiledContainer[] = [];
  for (const category of CONTAINER_CATEGORIES) {
    for (const loc of CLEANUP_CATEGORIES[category].containers) {
      const base = locations[loc.base];
      if (!base) continue;
      compiled.push({
        category,
        segments: [...segmentsOf(base), ...loc.path.toLowerCase().split('/').filter(Boolean)],
      });
    }
  }

  const lowerBase = (b: LocationBase) =>
    locations[b] ? win.resolve(locations[b]).toLowerCase() : '';
  const candidateBases = [
    ...new Set(['downloads', 'desktop'].map((b) => lowerBase(b as LocationBase))),
  ].filter(Boolean);
  const candidates: { file: FileEntry; lower: string }[] = [];

  let nextId = 0;
  const ids = new Map<string, string>();
  const idFor = (lower: string) => {
    let id = ids.get(lower);
    if (!id) ids.set(lower, (id = `i${(nextId++).toString(36)}`));
    return id;
  };
  const allowed = (p: string) => checkPath(p, guard).ok;

  return {
    keepAllFiles: (lower) => matchContainer(lower, compiled) !== null,

    onFile(file, lower) {
      if (candidateBases.some((b) => isSameOrInside(lower, b))) candidates.push({ file, lower });
    },

    finish(walk) {
      const claimed = new Set<string>();
      const containerPaths: string[] = [];
      const results = new Map<CategoryResult['id'], CleanupItem[]>();
      const push = (item: Omit<CleanupItem, 'id'>) => {
        const lower = item.path.toLowerCase();
        if (claimed.has(lower) || item.bytes <= 0 || !allowed(item.path)) return;
        claimed.add(lower);
        const list = results.get(item.category as CategoryResult['id']) ?? [];
        list.push({ ...item, id: idFor(lower) });
        results.set(item.category as CategoryResult['id'], list);
      };

      // 1. Containers: their direct contents, if old enough.
      for (const node of walk.nodes) {
        if (!node.allFiles) continue;
        const dirPath = nodePath(node);
        const category = matchContainer(dirPath.toLowerCase(), compiled);
        if (!category) continue;
        containerPaths.push(dirPath.toLowerCase());
        const cutoff = now - CLEANUP_CATEGORIES[category].minAgeHours * HOUR_MS;
        const safety = CLEANUP_CATEGORIES[category].safety;
        for (const child of node.children) {
          if (child.skipped || child.newestMs > cutoff) continue;
          push({
            path: nodePath(child),
            name: child.name,
            kind: 'folder',
            bytes: child.bytes,
            files: child.files,
            usedMs: child.newestMs,
            category,
            safety,
            node: child,
            file: null,
          });
        }
        for (const file of node.allFiles) {
          // Last use (opened or changed), so a file read moments ago is left alone.
          if (file.usedMs > cutoff) continue;
          push(fileItem(file, category, safety));
        }
      }
      const inContainer = (lower: string) => containerPaths.some((c) => isSameOrInside(lower, c));
      // Apps own everything in AppData (e.g. Docker's and WSL's virtual disks). Only the
      // known cache folders above may be cleaned there; anything else is treated as protected.
      const appDataRoots = (['localAppData', 'roamingAppData'] as const)
        .map(lowerBase)
        .filter(Boolean);
      const appOwned = (lower: string) =>
        !inContainer(lower) && appDataRoots.some((r) => isSameOrInside(lower, r));

      // 2. Installers and archives in Downloads / Desktop.
      const inst = CLEANUP_CATEGORIES.installers;
      const instBases = inst.bases.map(lowerBase).filter(Boolean);
      const instCutoff = now - inst.minAgeDays * DAY_MS;
      for (const { file, lower } of candidates) {
        if (inContainer(lower) || !instBases.some((b) => isSameOrInside(lower, b))) continue;
        if (!(inst.groups as FileTypeGroup[]).includes(fileTypeGroup(file.name))) continue;
        if (file.usedMs > instCutoff) continue;
        push(fileItem(file, 'installers', inst.safety));
      }

      // 3. Downloads not used for a while.
      const dl = lowerBase('downloads');
      const dlCutoff = now - settings.oldDownloadDays * DAY_MS;
      for (const { file, lower } of candidates) {
        if (!dl || inContainer(lower) || !isSameOrInside(lower, dl) || file.usedMs > dlCutoff) {
          continue;
        }
        push(fileItem(file, 'oldDownloads', CLEANUP_CATEGORIES.oldDownloads.safety));
      }

      // 4. Large files anywhere.
      for (const file of walk.largest) {
        const p = filePath(file);
        const lower = p.toLowerCase();
        if (
          file.bytes < settings.largeFileThresholdBytes ||
          inContainer(lower) ||
          appOwned(lower)
        ) {
          continue;
        }
        push(fileItem(file, 'largeFiles', CLEANUP_CATEGORIES.largeFiles.safety));
      }

      const categories: CategoryResult[] = (
        ['temp', 'browserCache', 'appCache', 'installers', 'oldDownloads', 'largeFiles'] as const
      ).map((id) => {
        const items = (results.get(id) ?? []).sort((a, b) => b.bytes - a.bytes);
        return {
          id,
          safety: CLEANUP_CATEGORIES[id].safety,
          bytes: items.reduce((sum, i) => sum + i.bytes, 0),
          items,
        };
      });

      // A file is Safe in the Large files list only if a Safe suggestion covers it (itself,
      // or a folder above it), so e.g. a temp file used today is not called safe.
      const safePaths = new Set(
        categories
          .filter((c) => c.safety === 'safe')
          .flatMap((c) => c.items.map((i) => i.path.toLowerCase())),
      );
      const coveredBySafe = (lower: string) => {
        for (let p = lower; p.includes('\\'); p = p.slice(0, p.lastIndexOf('\\'))) {
          if (safePaths.has(p)) return true;
        }
        return false;
      };

      // The Large files list: every big file, with what the app thinks of it.
      const largeFiles: LargeFileRow[] = walk.largest.map((file) => {
        const p = filePath(file);
        const lower = p.toLowerCase();
        const safety: Safety =
          !allowed(p) || appOwned(lower) ? 'protected' : coveredBySafe(lower) ? 'safe' : 'review';
        return {
          id: idFor(lower),
          path: p,
          name: file.name,
          folder: nodePath(file.dir),
          bytes: file.bytes,
          usedMs: file.usedMs,
          mtimeMs: file.mtimeMs,
          group: fileTypeGroup(file.name),
          safety,
          file,
        };
      });

      return { categories, largeFiles };
    },
  };
}

function fileItem(
  file: FileEntry,
  category: CategoryId,
  safety: CleanupItem['safety'],
): Omit<CleanupItem, 'id'> {
  return {
    path: filePath(file),
    name: file.name,
    kind: 'file',
    bytes: file.bytes,
    files: 1,
    usedMs: file.usedMs,
    category,
    safety,
    node: null,
    file,
  };
}
