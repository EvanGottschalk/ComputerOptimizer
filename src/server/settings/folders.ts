// Checks the folder lists in a settings patch: every entry must be a full local Windows path,
// and scan locations must be existing folders. Entries are saved tidied and de-duplicated.
import { stat } from 'node:fs/promises';
import path from 'node:path';
import type { SettingsPatch } from '@/lib/settingsSchema';
import { normalizeWindowsPath } from '@/server/safety/pathGuard';

export type FolderField = 'roots' | 'excludedFolders' | 'protectedFolders';
export type FolderProblem = {
  field: FolderField;
  folder: string;
  reason: 'not-a-path' | 'not-found';
};

const isFolder = (p: string) =>
  stat(p).then(
    (s) => s.isDirectory(),
    () => false,
  );

/** Tidied, de-duplicated paths, or the first entry that isn't a full local path. */
export function tidyFolders(list: string[]): { ok: string[] } | { bad: string } {
  const ok: string[] = [];
  const seen = new Set<string>();
  for (const raw of list) {
    const value = raw.trim(); // Pasted paths often carry spaces.
    const n = normalizeWindowsPath(value);
    if (!n.ok) return { bad: raw };
    if (seen.has(n.path)) continue;
    seen.add(n.path);
    ok.push(path.win32.resolve(value.replace(/\//g, '\\')));
  }
  return { ok };
}

/** Returns the patch with tidy folder lists, or the first problem found. */
export async function checkFolders(
  patch: SettingsPatch,
): Promise<{ patch: SettingsPatch } | { problem: FolderProblem }> {
  const out = structuredClone(patch);
  const fields: {
    field: FolderField;
    mustExist: boolean;
    get: () => string[] | undefined;
    set: (v: string[]) => void;
  }[] = [
    {
      field: 'roots',
      mustExist: true,
      get: () => out.scanning?.roots,
      set: (v) => (out.scanning!.roots = v),
    },
    {
      field: 'excludedFolders',
      mustExist: false,
      get: () => out.scanning?.excludedFolders,
      set: (v) => (out.scanning!.excludedFolders = v),
    },
    {
      field: 'protectedFolders',
      mustExist: false,
      get: () => out.safety?.protectedFolders,
      set: (v) => (out.safety!.protectedFolders = v),
    },
  ];
  for (const { field, mustExist, get, set } of fields) {
    const list = get();
    if (!list) continue;
    const tidied = tidyFolders(list);
    if ('bad' in tidied) return { problem: { field, folder: tidied.bad, reason: 'not-a-path' } };
    if (mustExist) {
      for (const folder of tidied.ok) {
        if (!(await isFolder(folder))) return { problem: { field, folder, reason: 'not-found' } };
      }
    }
    set(tidied.ok);
  }
  return { patch: out };
}
