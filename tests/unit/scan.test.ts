import { link, mkdir, mkdtemp, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createActivityLog } from '@/server/log/activityLog';
import { systemLocationsFromEnv } from '@/server/safety/systemLocations';
import { fileTypeGroup } from '@/server/scan/categories';
import { createScanManager, type ScanContext, type ScanManager } from '@/server/scan/scanManager';
import { addTopFile, LargestFiles, type FileEntry } from '@/server/scan/tree';
import { categoriesView, largeFilesView, summaryView, treeView } from '@/server/scan/views';
import { walk } from '@/server/scan/walker';
import { makeMessyTree, type MessyTree } from '../fixtures/makeMessyTree';

const LARGE = 6 * 1024 * 1024;
// The Large files list keeps files >= SCAN.largestFilesMinBytes (10 MiB), so the fixture's
// "large" files must be bigger than that (3 files, removed after the test).
const FIXTURE_LARGE = 12 * 1024 * 1024;

describe('tree helpers', () => {
  const f = (bytes: number) => ({ bytes }) as FileEntry;

  it('keeps the N biggest files, biggest first', () => {
    const list: FileEntry[] = [];
    for (const b of [5, 1, 9, 3, 7, 9]) addTopFile(list, f(b), 3);
    expect(list.map((x) => x.bytes)).toEqual([9, 9, 7]);
  });

  it('LargestFiles keeps the top N over the floor', () => {
    const heap = new LargestFiles(3, 2);
    for (const b of [1, 5, 2, 8, 3, 13, 4]) heap.add(f(b));
    expect(heap.sorted().map((x) => x.bytes)).toEqual([13, 8, 5]);
  });

  it('groups file types by extension', () => {
    expect(fileTypeGroup('Setup.EXE')).toBe('installers');
    expect(fileTypeGroup('clip.mp4')).toBe('video');
    expect(fileTypeGroup('disk.iso')).toBe('diskImages');
    expect(fileTypeGroup('README')).toBe('other');
  });
});

describe.runIf(process.platform === 'win32')('scan of the messy fixture', () => {
  let tree: MessyTree;
  let root: string;
  let profile: string;
  let bin: string;
  let scans: ScanManager;
  let context: ScanContext;
  let scanId: string;
  const local = () => path.join(profile, 'AppData', 'Local');

  beforeAll(async () => {
    tree = await makeMessyTree({ largeBytes: FIXTURE_LARGE });
    root = await realpath(tree.root);
    profile = path.join(root, 'Users', 'TestUser');
    bin = path.join(root, 'fake-recycle-bin');
    await mkdir(bin);
    // An app's own big file in AppData (like Docker's virtual disk): must never be suggested.
    const appDisk = path.join(local(), 'Docker', 'wsl', 'disk', 'docker_data.vhdx');
    await mkdir(path.dirname(appDisk), { recursive: true });
    await writeFile(appDisk, Buffer.alloc(FIXTURE_LARGE));
    context = {
      locations: {
        temp: path.join(local(), 'Temp'),
        localAppData: local(),
        roamingAppData: path.join(profile, 'AppData', 'Roaming'),
        downloads: path.join(profile, 'Downloads'),
        desktop: path.join(profile, 'Desktop'),
      },
      settings: { largeFileThresholdBytes: FIXTURE_LARGE, oldDownloadDays: 90 },
      guard: {
        system: systemLocationsFromEnv(
          {
            SystemRoot: path.join(root, 'Windows'),
            ProgramFiles: path.join(root, 'Program Files'),
            ProgramData: path.join(root, 'ProgramData'),
            USERPROFILE: profile,
          },
          [],
        ),
        allowedRoots: [profile],
        userProtected: [],
      },
      excluded: [],
    };
    scans = createScanManager({
      context: async () => context,
      log: () => createActivityLog(path.join(root, 'data')),
      mover: async (paths) => {
        for (const p of paths) {
          await rename(
            p,
            path.join(bin, `${Math.random().toString(36).slice(2)}-${path.basename(p)}`),
          );
        }
      },
    });
    const scan = await scans.start([profile]);
    scanId = scan.id;
    await scan.done;
  });

  afterAll(async () => {
    await tree?.cleanup();
  });

  it('finishes and totals every file under the profile', () => {
    const scan = scans.get(scanId)!;
    expect(scan.status).toBe('done');
    const underProfile = tree.files.filter((f) => f.rel.startsWith('Users/TestUser/'));
    // + the Docker disk added in beforeAll.
    expect(scan.result!.top.bytes).toBe(
      underProfile.reduce((s, f) => s + f.bytes, 0) + FIXTURE_LARGE,
    );
    expect(summaryView(scan).progress.files).toBe(underProfile.length + 1);
  });

  it('never follows the junction into the fake Windows folder', () => {
    const scan = scans.get(scanId)!;
    if (tree.junction) expect(scan.progress.links).toBe(1);
    const view = treeView(scan.result!, null)!;
    expect(view.entries.some((e) => e.name === 'LinkToWindows')).toBe(false);
  });

  it('suggests exactly the safe and review files, in the right categories', () => {
    const cats = categoriesView(scans.get(scanId)!.result!);
    const byCat = Object.fromEntries(cats.map((c) => [c.id, c.items.map((i) => i.path)]));
    const covered = (abs: string) =>
      cats.flatMap((c) => c.items).find((i) => abs === i.path || abs.startsWith(i.path + '\\'));

    for (const f of tree.files) {
      const abs = path.join(root, ...f.rel.split('/'));
      const item = covered(abs);
      if (f.expected === 'safe') expect(item?.safety, f.rel).toBe('safe');
      else if (f.expected === 'review') expect(item?.safety, f.rel).toBe('review');
      else expect(item, f.rel).toBeUndefined();
    }

    expect(byCat.temp!.map((p) => path.basename(p)).sort()).toEqual(['old-session-1.tmp', 'sub']);
    expect(byCat.browserCache!.map((p) => path.basename(p)).sort()).toEqual([
      'Cache_Data',
      'Cache_Data',
      'js',
    ]);
    expect(byCat.appCache!.map((p) => path.basename(p)).sort()).toEqual([
      'ExampleApp.exe.1234.dmp',
      '_cacache',
    ]);
    expect(byCat.installers!.map((p) => path.basename(p)).sort()).toEqual([
      'ExampleSetup-1.2.exe',
      'OtherTool.msi',
      'linux-distro.iso',
      'photos-backup.zip',
    ]);
    expect(byCat.oldDownloads!.map((p) => path.basename(p))).toEqual(['old-report.pdf']);
    expect(byCat.largeFiles!.map((p) => path.basename(p)).sort()).toEqual([
      'dataset.bin',
      'screen-recording.mp4',
    ]);
  });

  it('lists the large files, rating cache files safe and the rest review', () => {
    const rows = largeFilesView(scans.get(scanId)!.result!);
    expect(rows.map((r) => r.name).sort()).toEqual([
      'dataset.bin',
      'docker_data.vhdx',
      'linux-distro.iso',
      'screen-recording.mp4',
    ]);
    const safetyOf = Object.fromEntries(rows.map((r) => [r.name, r.safety]));
    expect(safetyOf['docker_data.vhdx']).toBe('protected');
    expect(safetyOf['dataset.bin']).toBe('review');
    expect(safetyOf['screen-recording.mp4']).toBe('review');
  });

  it('never cleans an app-owned AppData file, even when asked for its id', async () => {
    const result = scans.get(scanId)!.result!;
    const docker = largeFilesView(result).find((r) => r.name === 'docker_data.vhdx')!;
    const summary = (await scans.clean(scanId, [docker.id]))!;
    expect(summary.counts.moved).toBe(0);
    expect(summary.counts.blocked).toBe(1);
  });

  it('explores folders with crumbs, sizes, and drill-down', () => {
    const result = scans.get(scanId)!.result!;
    const top = treeView(result, null)!;
    expect(top.path).toBe(profile);
    expect(top.crumbs).toHaveLength(1);
    const appData = top.entries.find((e) => e.name === 'AppData')!;
    const down = treeView(result, appData.nodeId)!;
    expect(down.crumbs.map((c) => c.name)).toEqual([profile, 'AppData']);
    expect(down.entries[0]!.name).toBe('Local');
    expect(treeView(result, 99_999)).toBeNull();
  });

  it('cleans chosen items, refuses unknown ids, and updates the totals', async () => {
    const scan = scans.get(scanId)!;
    const before = scan.result!.top.bytes;
    const temp = categoriesView(scan.result!).find((c) => c.id === 'temp')!;
    const ids = temp.items.map((i) => i.id);

    const summary = (await scans.clean(scanId, [...ids, 'no-such-id']))!;
    expect(summary.counts.moved).toBe(ids.length);
    expect(summary.counts.blocked).toBe(1);
    expect(scan.result!.top.bytes).toBe(before - temp.bytes);
    expect(categoriesView(scan.result!).find((c) => c.id === 'temp')!.items).toEqual([]);
    expect(await readdir(bin)).toHaveLength(ids.length);

    // A second attempt finds them gone.
    const again = (await scans.clean(scanId, ids))!;
    expect(again.counts.missing).toBe(ids.length);
  });

  it('respects a folder protected after the scan, when given today’s guard', async () => {
    const scan = scans.get(scanId)!;
    const installers = categoriesView(scan.result!).find((c) => c.id === 'installers')!;
    const desktopItem = installers.items.find((i) => i.name === 'OtherTool.msi')!;
    const guard = {
      ...context.guard,
      userProtected: [path.join(profile, 'Desktop')],
    };
    const summary = (await scans.clean(scanId, [desktopItem.id], undefined, guard))!;
    expect(summary.results[0]).toMatchObject({ outcome: 'blocked', reason: 'user-protected' });
  });

  it('returns null when cleaning a scan that does not exist', async () => {
    expect(await scans.clean('nope', ['x'])).toBeNull();
  });
});

describe.runIf(process.platform === 'win32')('scanner behaviour', () => {
  let dir: string;
  beforeAll(async () => {
    dir = await realpath(await mkdtemp(path.join(os.tmpdir(), 'co-walk-')));
    for (let i = 0; i < 30; i++) {
      await mkdir(path.join(dir, `d${i}`, 'inner'), { recursive: true });
      await writeFile(path.join(dir, `d${i}`, 'inner', 'f.txt'), 'x'.repeat(i + 1));
    }
    await mkdir(path.join(dir, 'skip-me'));
    await writeFile(path.join(dir, 'skip-me', 'big.bin'), 'x'.repeat(1000));
  });
  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  const opts = {
    concurrency: 4,
    statBatch: 8,
    largestCount: 10,
    largestMinBytes: 1,
    topFilesPerFolder: 3,
  };

  it('skips folders it is told to, and marks missing roots as unreadable', async () => {
    const result = await walk({
      ...opts,
      roots: [dir, path.join(dir, 'does-not-exist')],
      skipFolder: (lower) => (lower.endsWith('skip-me') ? 'excluded' : null),
    });
    expect(result.progress.files).toBe(30);
    expect(result.top.bytes).toBe((30 * 31) / 2);
    const skipped = result.nodes.find((n) => n.name === 'skip-me')!;
    expect(skipped.skipped).toBe('excluded');
    expect(result.top.children[1]!.skipped).toBe('denied');
    expect(result.largest[0]!.bytes).toBe(30);
  });

  it('counts a hard-linked file once', async () => {
    const linkDir = path.join(dir, 'links');
    await mkdir(linkDir);
    await writeFile(path.join(linkDir, 'original.bin'), 'x'.repeat(500));
    await link(path.join(linkDir, 'original.bin'), path.join(linkDir, 'second-name.bin'));
    const result = await walk({ ...opts, roots: [linkDir] });
    expect(result.progress.files).toBe(2);
    expect(result.top.bytes).toBe(500);
    await rm(linkDir, { recursive: true });
  });

  it('stops when cancelled', async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await walk({ ...opts, roots: [dir], signal: controller.signal });
    expect(result.cancelled).toBe(true);
    expect(result.progress.files).toBe(0);
  });

  it('runs one scan at a time and reports progress and cancellation', async () => {
    const ctx: ScanContext = {
      locations: { temp: '', localAppData: '', roamingAppData: '', downloads: '', desktop: '' },
      settings: { largeFileThresholdBytes: LARGE, oldDownloadDays: 90 },
      guard: {
        system: systemLocationsFromEnv({}, []),
        allowedRoots: [dir],
        userProtected: [],
      },
      excluded: [],
    };
    const manager = createScanManager({
      context: async () => ctx,
      log: () => createActivityLog(path.join(dir, 'log')),
    });
    const first = await manager.start([dir]);
    const events: string[] = [];
    manager.subscribe(first.id, (e) => events.push(e.type));
    const second = await manager.start([dir]); // Cancels the first.
    await Promise.all([first.done, second.done]);
    expect(first.status).toBe('cancelled');
    expect(second.status).toBe('done');
    expect(events.at(-1)).toBe('finished');
    expect(manager.latest()!.id).toBe(second.id);
    expect(manager.cancel(second.id)).toBe(false);
  });

  it('holds a paused scan still until it is resumed or cancelled', async () => {
    const ctx: ScanContext = {
      locations: { temp: '', localAppData: '', roamingAppData: '', downloads: '', desktop: '' },
      settings: { largeFileThresholdBytes: LARGE, oldDownloadDays: 90 },
      guard: { system: systemLocationsFromEnv({}, []), allowedRoots: [dir], userProtected: [] },
      excluded: [],
    };
    const manager = createScanManager({
      context: async () => ctx,
      log: () => createActivityLog(path.join(dir, 'log')),
    });
    const settledWithin = (p: Promise<void>, ms: number) =>
      Promise.race([
        p.then(() => true),
        new Promise<boolean>((r) => setTimeout(() => r(false), ms)),
      ]);

    const scan = await manager.start([dir]);
    const events: string[] = [];
    manager.subscribe(scan.id, (e) => events.push(e.type));
    expect(manager.pause(scan.id)).toBe(true);
    expect(scan.paused).toBe(true);
    expect(events).toEqual(['progress']); // The browser hears about the pause at once.
    expect(await settledWithin(scan.done, 200)).toBe(false);
    expect(scan.status).toBe('running');

    expect(manager.resume(scan.id)).toBe(true);
    await scan.done;
    expect(scan.status).toBe('done');
    expect(scan.paused).toBe(false);
    expect(manager.pause(scan.id)).toBe(false); // Finished scans can't be paused.

    const again = await manager.start([dir]);
    manager.pause(again.id);
    manager.cancel(again.id); // Cancelling while paused ends it straight away.
    expect(await settledWithin(again.done, 2_000)).toBe(true);
    expect(again.status).toBe('cancelled');
  });
});
