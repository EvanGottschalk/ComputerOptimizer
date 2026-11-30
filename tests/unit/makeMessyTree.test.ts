import { existsSync } from 'node:fs';
import { lstat, readlink, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeMessyTree, type MessyTree } from '../fixtures/makeMessyTree';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('makeMessyTree fixture', () => {
  let tree: MessyTree;

  beforeAll(async () => {
    tree = await makeMessyTree({ smallBytes: 1024, largeBytes: 64 * 1024 });
  });

  afterAll(async () => {
    await tree?.cleanup();
  });

  it('creates the tree inside the OS temp folder', () => {
    expect(path.dirname(tree.root)).toBe(path.resolve(os.tmpdir()));
  });

  it('writes every file with the requested size and age', async () => {
    for (const file of tree.files) {
      const s = await stat(file.abs);
      expect(s.size, file.rel).toBe(file.bytes);
      const ageDays = (Date.now() - s.mtimeMs) / DAY_MS;
      expect(Math.abs(ageDays - file.ageDays), file.rel).toBeLessThan(1);
    }
    expect(tree.totalBytes).toBe(tree.files.reduce((n, f) => n + f.bytes, 0));
  });

  it('covers every safety rating', () => {
    const ratings = new Set(tree.files.map((f) => f.expected));
    expect([...ratings].sort()).toEqual(['ignored', 'protected', 'review', 'safe']);
  });

  it.runIf(process.platform === 'win32')(
    'creates a junction into the fake Windows folder',
    async () => {
      expect(tree.junction).not.toBeNull();
      const info = await lstat(tree.junction!);
      expect(info.isSymbolicLink()).toBe(true);
      expect(path.resolve(await readlink(tree.junction!))).toBe(path.join(tree.root, 'Windows'));
    },
  );

  it('cleanup removes the whole tree', async () => {
    const extra = await makeMessyTree({ smallBytes: 16, largeBytes: 32 });
    await extra.cleanup();
    expect(existsSync(extra.root)).toBe(false);
  });
});
