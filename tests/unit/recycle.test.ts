import { chmod, mkdir, readdir, realpath, rename, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  recycleItems,
  recycleBinMover,
  type Mover,
  type RecycleItem,
} from '@/server/actions/recycle';
import { createActivityLog, type ActivityLog } from '@/server/log/activityLog';
import type { GuardContext } from '@/server/safety/pathGuard';
import { systemLocationsFromEnv } from '@/server/safety/systemLocations';
import { makeMessyTree, type MessyTree } from '../fixtures/makeMessyTree';

// These tests never touch the real Recycle Bin: the "bin" is a folder inside the fixture.
describe.runIf(process.platform === 'win32')('recycleItems', () => {
  let tree: MessyTree;
  let root: string;
  let profile: string;
  let bin: string;
  let guard: GuardContext;
  let log: ActivityLog;

  beforeAll(async () => {
    tree = await makeMessyTree({ largeBytes: 64 * 1024, withJunction: true });
    root = await realpath(tree.root);
    profile = path.join(root, 'Users', 'TestUser');
    guard = {
      system: systemLocationsFromEnv(
        {
          SystemRoot: path.join(root, 'Windows'),
          ProgramData: path.join(root, 'ProgramData'),
          USERPROFILE: profile,
        },
        [],
      ),
      allowedRoots: [profile],
      userProtected: [],
    };
  });
  afterAll(async () => {
    await tree?.cleanup();
  });

  beforeEach(async () => {
    bin = path.join(root, `bin-${Math.random().toString(36).slice(2)}`);
    await mkdir(bin);
    log = createActivityLog(path.join(root, `data-${Math.random().toString(36).slice(2)}`));
  });

  const fakeBin: Mover = async (paths) => {
    for (const p of paths) await rename(p, path.join(bin, `${Date.now()}-${path.basename(p)}`));
  };

  const at = (rel: string) => path.join(root, ...rel.split('/'));
  let n = 0;
  const item = (rel: string, bytes = 4096): RecycleItem => ({
    id: `i${n++}`,
    path: at(rel),
    bytes,
  });

  async function scratch(name: string): Promise<string> {
    const rel = `Users/TestUser/Downloads/${name}`;
    await writeFile(at(rel), 'x');
    return rel;
  }

  it('moves approved items, blocks protected ones, and logs one entry', async () => {
    const safe = item('Users/TestUser/AppData/Local/Temp/old-session-1.tmp');
    const review = item('Users/TestUser/Downloads/linux-distro.iso', 64 * 1024);
    const creds = item('Users/TestUser/AppData/Local/Google/Chrome/User Data/Default/Login Data');
    const system = item('Windows/System32/drivers/etc/hosts');
    const missing = item('Users/TestUser/Downloads/never-existed.zip');

    const summary = await recycleItems([safe, review, creds, system, missing], {
      guard,
      log,
      mover: fakeBin,
    });

    expect(summary.results.map((r) => [r.id, r.outcome, r.reason])).toEqual([
      [safe.id, 'moved', undefined],
      [review.id, 'moved', undefined],
      [creds.id, 'blocked', 'protected-name'],
      [system.id, 'blocked', 'system-location'],
      [missing.id, 'missing', 'not-found'],
    ]);
    expect(summary.movedBytes).toBe(4096 + 64 * 1024);
    expect(summary.counts).toEqual({ moved: 2, blocked: 2, missing: 1, 'in-use': 0, failed: 0 });
    expect(await readdir(bin)).toHaveLength(2);

    const [entry] = (await log.list()).entries;
    expect(entry).toMatchObject({
      action: 'recycle',
      target: '5',
      outcome: 'partial',
      bytes: 4096 + 64 * 1024,
    });
    expect(entry!.items).toHaveLength(5);
    expect(entry!.items![2]).toMatchObject({ outcome: 'blocked', reason: 'protected-name' });
  });

  it('moves a file listed twice only once', async () => {
    const rel = await scratch('twice.txt');
    const a = item(rel, 10);
    const b = { ...item(rel, 10), path: at(rel).toUpperCase() };
    const summary = await recycleItems([a, b], { guard, log, mover: fakeBin });
    expect(summary.results.map((r) => r.outcome)).toEqual(['moved', 'missing']);
    expect(summary.results[1]!.reason).toBe('duplicate');
    expect(summary.movedBytes).toBe(10);
  });

  it('retries one by one when the batch fails', async () => {
    const rels = [await scratch('r1.txt'), await scratch('r2.txt')];
    let calls = 0;
    const flaky: Mover = async (paths) => {
      calls++;
      if (paths.length > 1) throw new Error('batch failed');
      await fakeBin(paths);
    };
    const summary = await recycleItems(
      rels.map((r) => item(r)),
      { guard, log, mover: flaky },
    );
    expect(summary.results.map((r) => r.outcome)).toEqual(['moved', 'moved']);
    expect(calls).toBe(3);
    expect((await log.list()).entries[0]!.outcome).toBe('done');
  });

  it('reports failures with the error, and in-use for files that cannot be opened', async () => {
    const stuck = await scratch('stuck.txt');
    const readOnly = await scratch('locked.txt');
    await chmod(at(readOnly), 0o444); // Can't be opened for writing, like a file in use.
    const refuse: Mover = async () => {
      throw new Error('access denied by test');
    };
    try {
      const summary = await recycleItems([item(stuck), item(readOnly)], {
        guard,
        log,
        mover: refuse,
      });
      expect(summary.results.map((r) => [r.outcome, r.reason])).toEqual([
        ['failed', 'access denied by test'],
        ['in-use', undefined],
      ]);
      expect((await log.list()).entries[0]!.outcome).toBe('failed');
    } finally {
      await chmod(at(readOnly), 0o666);
    }
  });

  it('notes when a mover silently leaves an item in place', async () => {
    const rel = await scratch('ignored.txt');
    const summary = await recycleItems([item(rel)], { guard, log, mover: async () => undefined });
    expect(summary.results[0]).toMatchObject({ outcome: 'failed', reason: 'still-present' });
  });

  it('logs "blocked" when nothing was allowed, and nothing at all for an empty request', async () => {
    const summary = await recycleItems([item('Windows/Temp/admin-only.tmp')], {
      guard,
      log,
      mover: fakeBin,
    });
    expect(summary.counts.blocked).toBe(1);
    expect((await log.list()).entries[0]!.outcome).toBe('blocked');

    const emptyLog = createActivityLog(path.join(root, 'empty-log'));
    expect((await recycleItems([], { guard, log: emptyLog, mover: fakeBin })).results).toEqual([]);
    expect((await emptyLog.list()).entries).toEqual([]);
  });
});

/**
 * Opt-in: really sends one tiny file to YOUR Recycle Bin, to prove the Windows helper works.
 * Run with:  CO_TEST_REAL_RECYCLE=1 npx vitest run tests/unit/recycle.test.ts
 */
describe.runIf(process.platform === 'win32' && process.env.CO_TEST_REAL_RECYCLE === '1')(
  'real Recycle Bin',
  () => {
    let dir: string;
    beforeAll(async () => {
      dir = await realpath(os.tmpdir());
    });

    it('moves a file whose name looks like a glob pattern, and nothing else', async () => {
      const target = path.join(dir, `co-recycle-selftest-[${Date.now()}]*.txt`.replace('*', ''));
      const neighbour = path.join(dir, `co-recycle-selftest-neighbour-${Date.now()}.txt`);
      await writeFile(target, 'ComputerOptimizer self-test. Safe to delete.');
      await writeFile(neighbour, 'must stay');
      await recycleBinMover([target]);
      const left = await readdir(dir);
      expect(left).not.toContain(path.basename(target));
      expect(left).toContain(path.basename(neighbour));
      await recycleBinMover([neighbour]);
    });
  },
);

afterEach(() => undefined);
