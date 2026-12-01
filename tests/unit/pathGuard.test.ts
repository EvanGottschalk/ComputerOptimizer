import { realpath } from 'node:fs/promises';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  assertMutable,
  checkPath,
  isSameOrInside,
  normalizeWindowsPath,
  type GuardContext,
  type GuardFs,
  type GuardReason,
  type SystemLocations,
} from '@/server/safety/pathGuard';
import { systemLocationsFromEnv } from '@/server/safety/systemLocations';
import { makeMessyTree, type MessyTree } from '../fixtures/makeMessyTree';

const system: SystemLocations = {
  protectedRoots: ['C:\\Windows', 'C:\\Program Files', 'C:\\ProgramData'],
  userProfile: 'C:\\Users\\Ann',
  usersRoot: 'C:\\Users',
  profileProtected: [
    'C:\\Users\\Ann\\AppData\\Roaming\\Microsoft\\Credentials',
    'C:\\Users\\Ann\\AppData\\Local\\Packages',
  ],
  appLocations: [
    'C:\\Users\\Ann\\code\\ComputerOptimizer',
    'C:\\Users\\Ann\\AppData\\Roaming\\ComputerOptimizer',
  ],
};

const ctx: GuardContext = {
  system,
  allowedRoots: ['C:\\Users\\Ann', 'D:\\Media', 'E:\\'],
  userProtected: ['C:\\Users\\Ann\\Pictures\\Family'],
};

const ANN = 'C:\\Users\\Ann';

describe('normalizeWindowsPath', () => {
  it.each<[string, string]>([
    ['C:/Users/Ann/Downloads/a.zip', 'c:\\users\\ann\\downloads\\a.zip'],
    ['C:\\Users\\Ann\\Downloads\\', 'c:\\users\\ann\\downloads'],
    ['C:\\Users\\Ann\\.\\Downloads\\\\a.zip', 'c:\\users\\ann\\downloads\\a.zip'],
    ['C:\\Users\\Ann\\x\\..\\y', 'c:\\users\\ann\\y'],
    ['c:\\', 'c:\\'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizeWindowsPath(input)).toEqual({ ok: true, path: expected });
  });

  it.each<[unknown, GuardReason]>([
    ['', 'invalid-path'],
    ['   ', 'invalid-path'],
    ['C:\\a\0b', 'invalid-path'],
    [42, 'invalid-path'],
    ['\\\\server\\share\\file', 'network-path'],
    ['//server/share/file', 'network-path'],
    ['\\\\?\\C:\\Windows', 'network-path'],
    ['\\\\.\\PhysicalDrive0', 'network-path'],
    ['relative\\file.txt', 'not-absolute'],
    ['C:file.txt', 'not-absolute'],
    ['\\Windows\\file', 'not-absolute'],
    [`${ANN}\\file.txt:hidden`, 'invalid-path'],
    ['C:\\Windows.\\System32', 'invalid-path'],
    [`${ANN}\\folder \\file`, 'invalid-path'],
    [`${ANN}\\...`, 'invalid-path'],
  ])('rejects %j as %s', (input, reason) => {
    expect(normalizeWindowsPath(input as string)).toEqual({ ok: false, reason });
  });
});

describe('isSameOrInside', () => {
  it('handles equal, inside, sibling-prefix and drive roots', () => {
    expect(isSameOrInside('c:\\a', 'c:\\a')).toBe(true);
    expect(isSameOrInside('c:\\a\\b', 'c:\\a')).toBe(true);
    expect(isSameOrInside('c:\\ab', 'c:\\a')).toBe(false);
    expect(isSameOrInside('c:\\a', 'c:\\')).toBe(true);
    expect(isSameOrInside('d:\\a', 'c:\\')).toBe(false);
  });
});

describe('checkPath', () => {
  it.each<[string, GuardReason | 'ok']>([
    // Allowed.
    [`${ANN}\\Downloads\\setup.exe`, 'ok'],
    [`${ANN}\\AppData\\Local\\Temp\\old.tmp`, 'ok'],
    [`${ANN}\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Cache\\f_1`, 'ok'],
    ['D:\\Media\\movie.mp4', 'ok'],
    ['e:\\backup.iso', 'ok'],
    ['C:/USERS/ANN/Videos/clip.MP4', 'ok'],

    // Unusable input.
    ['', 'invalid-path'],
    ['\\\\nas\\share\\a', 'network-path'],
    ['Downloads\\a', 'not-absolute'],

    // Drives.
    ['C:\\', 'drive-root'],
    ['D:/', 'drive-root'],

    // Protected names anywhere.
    [`${ANN}\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Login Data`, 'protected-name'],
    [
      `${ANN}\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Network\\Cookies`,
      'protected-name',
    ],
    [`${ANN}\\NTUSER.DAT{016888bd}.TM.blf`, 'protected-name'],
    [`${ANN}\\code\\other\\.git\\objects\\ab`, 'protected-name'],
    ['D:\\Media\\.ssh\\id_ed25519', 'protected-name'],
    ['D:\\Media\\crypto\\wallet.dat', 'protected-name'],

    // Secret files.
    [`${ANN}\\Downloads\\server.pem`, 'protected-extension'],
    [`${ANN}\\Documents\\Passwords.KDBX`, 'protected-extension'],

    // System locations, including via "..".
    ['C:\\Windows\\Temp\\x.tmp', 'system-location'],
    ['c:\\program files\\App\\app.exe', 'system-location'],
    ['C:\\ProgramData', 'system-location'],
    [`${ANN}\\Downloads\\..\\..\\..\\Windows\\notepad.exe`, 'system-location'],
    [`${ANN}\\AppData\\Local\\Packages\\Some.App\\cache`, 'system-location'],
    [`${ANN}\\AppData\\Roaming\\Microsoft\\Credentials`, 'system-location'],

    // The app's own files, and folders that contain them.
    [`${ANN}\\code\\ComputerOptimizer\\src\\app.ts`, 'app-location'],
    [`${ANN}\\code`, 'app-location'],
    [`${ANN}\\AppData\\Roaming\\ComputerOptimizer\\settings.json`, 'app-location'],

    // Profiles.
    [ANN, 'profile-root'],
    [`${ANN}\\`, 'profile-root'],
    ['C:\\Users', 'profile-root'],
    ['C:\\Users\\Bob\\Downloads\\a.zip', 'other-user'],
    ['C:\\Users\\Annabel\\a.zip', 'other-user'],

    // Folders that would sweep up protected ones.
    [`${ANN}\\AppData`, 'contains-protected'],
    [`${ANN}\\AppData\\Local`, 'contains-protected'],

    // User-protected folders, and folders containing them.
    [`${ANN}\\Pictures\\Family\\2019\\beach.jpg`, 'user-protected'],
    [`${ANN}\\Pictures`, 'user-protected'],

    // Not inside an allowed root (the root itself doesn't count).
    ['D:\\Media', 'outside-allowed'],
    ['D:\\Other\\a.txt', 'outside-allowed'],
    ['F:\\Games\\big.pak', 'outside-allowed'],
  ])('%s → %s', (input, expected) => {
    const result = checkPath(input, ctx);
    if (expected === 'ok') expect(result.ok).toBe(true);
    else expect(result).toEqual({ ok: false, reason: expected });
  });

  it('returns the normalized path when approved', () => {
    expect(checkPath('D:/Media/Movie.mp4', ctx)).toEqual({
      ok: true,
      path: 'd:\\media\\movie.mp4',
    });
  });

  it('blocks a folder that contains the profile when profiles live elsewhere', () => {
    const elsewhere: GuardContext = {
      ...ctx,
      allowedRoots: ['D:\\'],
      system: { ...system, userProfile: 'D:\\Profiles\\Ann', usersRoot: 'C:\\Users' },
    };
    expect(checkPath('D:\\Profiles', elsewhere)).toEqual({
      ok: false,
      reason: 'contains-protected',
    });
    expect(checkPath('D:\\Profiles\\Ann\\a.txt', elsewhere).ok).toBe(true);
  });

  it('ignores unusable entries in its own configuration instead of failing open', () => {
    const messy: GuardContext = {
      system: {
        protectedRoots: ['', 'relative', 'C:\\Windows'],
        userProfile: '',
        usersRoot: '',
        profileProtected: [''],
        appLocations: [''],
      },
      allowedRoots: ['', 'D:\\Media'],
      userProtected: [''],
    };
    expect(checkPath('D:\\Media\\a.mp4', messy).ok).toBe(true);
    expect(checkPath('C:\\Windows\\a', messy)).toEqual({ ok: false, reason: 'system-location' });
    expect(checkPath('C:\\Users\\Bob\\a', messy)).toEqual({ ok: false, reason: 'outside-allowed' });
  });

  it('blocks everything when no roots are allowed', () => {
    expect(checkPath(`${ANN}\\Downloads\\a.zip`, { ...ctx, allowedRoots: [] })).toEqual({
      ok: false,
      reason: 'outside-allowed',
    });
  });
});

describe('assertMutable (fake file system)', () => {
  const file = `${ANN}\\Downloads\\Setup.exe`;
  const plain = { isSymbolicLink: () => false };
  const fsWith = (over: Partial<GuardFs>): GuardFs => ({
    lstat: async () => plain,
    realpath: async (p) => p,
    ...over,
  });

  it('approves an existing, real file and keeps its casing', async () => {
    expect(await assertMutable(file, ctx, fsWith({}))).toEqual({ ok: true, path: file });
  });

  it('accepts a real path that differs only in case', async () => {
    const fs = fsWith({ realpath: async (p) => p.toUpperCase() });
    expect((await assertMutable(file, ctx, fs)).ok).toBe(true);
  });

  it('applies the string rules before touching the disk', async () => {
    let touched = false;
    const fs = fsWith({ lstat: async () => ((touched = true), plain) });
    expect(await assertMutable('C:\\Windows\\a.dll', ctx, fs)).toEqual({
      ok: false,
      reason: 'system-location',
    });
    expect(touched).toBe(false);
  });

  it.each<[string, Partial<GuardFs>, GuardReason]>([
    [
      'missing file',
      { lstat: () => Promise.reject(Object.assign(new Error(), { code: 'ENOENT' })) },
      'not-found',
    ],
    [
      'access denied',
      { lstat: () => Promise.reject(Object.assign(new Error(), { code: 'EPERM' })) },
      'unreadable',
    ],
    ['odd error', { lstat: () => Promise.reject('boom') }, 'unreadable'],
    ['item is a link', { lstat: async () => ({ isSymbolicLink: () => true }) }, 'link'],
    ['realpath fails', { realpath: () => Promise.reject(new Error('x')) }, 'unreadable'],
    ['parent is a junction', { realpath: async () => 'C:\\Windows\\System32\\x.exe' }, 'link'],
    ['8.3 short name', { realpath: async () => `${ANN}\\Downloads\\SETUP~1.EXE` }, 'link'],
  ])('%s → %s', async (_label, over, reason) => {
    expect(await assertMutable(file, ctx, fsWith(over))).toEqual({ ok: false, reason });
  });
});

describe.runIf(process.platform === 'win32')('assertMutable (real fixture tree)', () => {
  let tree: MessyTree;
  let fixtureCtx: GuardContext;
  let root: string;

  beforeAll(async () => {
    tree = await makeMessyTree({ largeBytes: 64 * 1024 });
    root = await realpath(tree.root);
    const profile = path.join(root, 'Users', 'TestUser');
    fixtureCtx = {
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
    };
  });

  afterAll(async () => {
    await tree?.cleanup();
  });

  it('approves every fixture file except the protected ones', async () => {
    for (const f of tree.files) {
      const result = await assertMutable(path.join(root, ...f.rel.split('/')), fixtureCtx);
      expect(result.ok, `${f.rel} (${f.expected})`).toBe(f.expected !== 'protected');
    }
  });

  it('refuses the junction itself and anything reached through it', async () => {
    if (!tree.junction) return; // Junctions unavailable on this machine.
    const link = path.join(root, 'Users', 'TestUser', 'LinkToWindows');
    expect(await assertMutable(link, fixtureCtx)).toEqual({ ok: false, reason: 'link' });
    const through = path.join(link, 'System32', 'drivers', 'etc', 'hosts');
    expect(await assertMutable(through, fixtureCtx)).toEqual({ ok: false, reason: 'link' });
  });

  it('reports a missing file', async () => {
    const gone = path.join(root, 'Users', 'TestUser', 'Downloads', 'never-existed.zip');
    expect(await assertMutable(gone, fixtureCtx)).toEqual({ ok: false, reason: 'not-found' });
  });
});

describe('systemLocationsFromEnv', () => {
  it('reads variables case-insensitively and adds the fixed drive folders', () => {
    const loc = systemLocationsFromEnv(
      {
        systemroot: 'C:\\WINDOWS',
        SYSTEMDRIVE: 'C:',
        USERPROFILE: 'C:\\Users\\Ann',
        ProgramData: '  ',
      },
      ['C:\\app'],
    );
    expect(loc.protectedRoots).toContain('C:\\WINDOWS');
    expect(loc.protectedRoots).toContain('C:\\Program Files (x86)');
    expect(loc.protectedRoots).toContain('C:\\$Recycle.Bin');
    expect(loc.protectedRoots.filter((p) => p.toLowerCase() === 'c:\\windows')).toHaveLength(1);
    expect(loc.userProfile).toBe('C:\\Users\\Ann');
    expect(loc.usersRoot).toBe('C:\\Users');
    expect(loc.profileProtected).toContain('C:\\Users\\Ann\\AppData\\Local\\Packages');
    expect(loc.appLocations).toEqual(['C:\\app']);
  });

  it('falls back to C: and C:\\Users when variables are missing', () => {
    const loc = systemLocationsFromEnv({}, []);
    expect(loc.protectedRoots).toContain('C:\\Windows');
    expect(loc.userProfile).toBe('');
    expect(loc.usersRoot).toBe('C:\\Users');
    expect(loc.profileProtected).toEqual([]);
  });

  it('uses another system drive when Windows lives there', () => {
    const loc = systemLocationsFromEnv({ SystemDrive: 'D:\\' }, []);
    expect(loc.protectedRoots).toContain('D:\\Windows');
  });
});
