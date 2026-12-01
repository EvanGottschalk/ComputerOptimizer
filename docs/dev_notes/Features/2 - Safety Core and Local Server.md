# 2 - Safety Core and Local Server

*Built in Phase 2 (2026-11-30). Plan: `Plans/1 - Initial Development Plan.md`.*

## What It Is (for users)

The part of ComputerOptimizer that does the real work on the computer, and the rules that keep it from doing harm. Users mostly never see it; they see its effects:

- **The sidebar drive gauge shows real numbers.** It reads how full the Windows drive is when the app opens.
- **Only you can use the app.** It answers only to this computer (`127.0.0.1`). Other websites open in the browser can't call it or change anything, and neither can other devices on the network.
- **Nothing can be deleted permanently.** Cleanup moves files to the **Recycle Bin**, so anything can be restored from there.
- **Some places are never touched,** whatever a scan suggests and whatever the screen asks for: Windows, installed programs, browser passwords and cookies, keys and password files, other users' files, and the app's own files. See "What the guard protects" below.
- **Every change is recorded** in an activity history (shown in Settings › Activity from Phase 5).
- **Settings are remembered** between launches, in `%APPDATA%\ComputerOptimizer\settings.json`.

## What the Guard Protects

`src/server/safety/pathGuard.ts` must approve a path before anything moves it. It refuses, with a reason the UI can show (`GUARD_REASON_TEXT` in `config/ui_text.ts`):

| Refused | Examples | Reason code |
|---|---|---|
| Not a usable local path | relative paths, `file.txt:stream`, `Windows.` (trailing dot or space) | `invalid-path`, `not-absolute` |
| Network or device paths | `\\server\share`, `\\?\…`, `\\.\…` | `network-path` |
| A whole drive | `C:\`, `D:\` | `drive-root` |
| Windows and programs | `%SystemRoot%`, Program Files (both), `ProgramData`, `Public`, `$Recycle.Bin`, `System Volume Information`, `Recovery`… | `system-location` |
| Sensitive parts of the profile | `AppData\Roaming\Microsoft\{Credentials,Protect,Crypto,SystemCertificates}`, `Start Menu`, `AppData\Local\Packages`, `WindowsApps`, `Vault` | `system-location` |
| Anything that contains one of the above | `…\AppData`, `C:\Users` | `contains-protected` |
| The profile folder itself, or another user's | `C:\Users\You`, `C:\Users\Someone` | `profile-root`, `other-user` |
| Protected names anywhere | `Login Data`, `Cookies`, `Web Data`, `Local State`, `Bookmarks`, `logins.json`, `key4.db`, `NTUSER.DAT*`, `.git`, `.ssh`, `.aws`, `wallet.dat`, `keystore`, `pagefile.sys`… | `protected-name` |
| Secret files | `.kdbx`, `.pem`, `.key`, `.pfx`, `.p12`, `.ppk`, `.ovpn` | `protected-extension` |
| The app itself | the app's folder and its data folder (or any folder containing them) | `app-location` |
| Folders you protected | Settings › Safety (Phase 5) | `user-protected` |
| Outside what was scanned | anything not strictly inside an allowed root | `outside-allowed` |
| Links | the item is a junction or symlink, **or any folder on the way to it is**, or it was given by an 8.3 short name | `link` |
| Gone / unreadable | | `not-found`, `unreadable` |

All lists live in `config/cleanup_config.ts` (`PATH_GUARD`). Comparisons are case-insensitive.

## How It Works (technical)

### Request security (`src/proxy.ts`, `src/server/security/`)
`src/proxy.ts` is Next 16's replacement for middleware. It runs before **every** request (pages, API, assets) and asks `checkRequest()` (`requestGuard.ts`, a pure function):

1. **Host** must be `127.0.0.1:4710` or `localhost:4710`. This blocks DNS rebinding.
2. **Origin**, if present, must be `http://127.0.0.1:4710` or `http://localhost:4710`.
3. **Sec-Fetch-Site**, if present, must be `same-origin` or `none` for API calls and for anything that isn't GET/HEAD/OPTIONS. Following a link from another site to a *page* is allowed, because that site can't read the page.
4. Every request that **isn't GET/HEAD/OPTIONS** must carry the **session token** in the `X-CO-Token` header. It's compared in constant time.

Every response also carries hardening headers (Phase 6; `SECURITY_HEADERS`):
- the app can never be shown inside another site's frame (`X-Frame-Options: DENY`, `frame-ancestors 'none'`), so no site can trick clicks onto its buttons
- `nosniff`, `no-referrer`
- camera, microphone and location are denied

A refused request gets **403**: JSON `{ error: { code, message } }` for `/api/*`, plain text otherwise.

**Session token lifecycle:**
- `scripts/launch.ts` creates 32 random bytes (base64url) on each launch and passes them to the server as `CO_SESSION_TOKEN`. This is not a `.env` value.
- `sessionToken.ts` reads it. If the server was started another way, it generates one and keeps it on `globalThis`, so the proxy and the routes agree.
- `SessionTokenMeta` (in the root layout's `<head>`) renders `<meta name="co-session-token">`. It calls `connection()`, so the token is never baked in at build time. Because of this, **every page is rendered per request**.
- `src/lib/apiClient.ts` adds the header automatically for changes.

### Path guard (`src/server/safety/`)
- `checkPath(path, ctx)`: pure string rules on the normalized lowercase path.
- `assertMutable(path, ctx, fs?)`: runs `checkPath`, then `lstat` (refuses links and missing items), then `realpath`. The real path must equal the checked path, or it's a `link`. This catches junctions in parent folders and 8.3 names. It returns the path with its original casing.
- `GuardContext` = `{ system, allowedRoots, userProtected }`. `systemLocationsFromEnv()` builds `system` from the Windows environment. `services().guardContextFor(roots)` builds the full context for a cleanup run (Phase 3).
- **Order matters:** checks run from most to least specific, so the reason shown is the most useful one.
- **100% test coverage is enforced** (`npm run test:coverage` fails below it), including against the fake "messy computer" fixture with a real junction.

### Recycle Bin (`src/server/actions/recycle.ts`)
`recycleItems(items, { guard, log })`:
1. Runs the guard on each item. Refused items become `blocked` (or `missing` when the item is gone). Duplicates are moved once.
2. Moves all approved items in one batch with `trash(paths, { glob: false })`.
3. Checks each item on disk. Anything still there is retried on its own. If it's still there after that, it's `in-use` (it can't be opened for writing) or `failed` (with the error).
4. Writes **one** activity entry with per-item results, and returns `{ results, movedBytes, counts }`.

`trash` runs a small helper `.exe` from its package folder, so `next.config.ts` lists it in `serverExternalPackages`.

### Platform adapter (`src/server/platform/`)
- `PlatformAdapter` (`types.ts`) has `listDrives`, `knownFolders`, `recycleBinInfo`, `listStartupItems`, `listPowerPlans`. All are read-only. The changing methods arrive in Phase 4.
- `windows.ts` implements it by running **fixed** scripts in `scripts/*.ps1` through `runPowerShell()`:
  - It calls `%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe` by absolute path.
  - It passes `-NoProfile -NonInteractive -ExecutionPolicy Bypass -File <script>`. The bypass applies to that one process only, never to the computer's policy.
  - Arguments are separate argv entries.
  - Only names on the `SCRIPTS` list can run.
  - It has a timeout.
  - The JSON output is validated with zod; anything unexpected raises a `PlatformError`, which the API returns as a 502.
- Drives, known folders, and Recycle Bin info are cached for a few seconds (`PLATFORM.cacheMs`).

| Script | Reads | Notes |
|---|---|---|
| `drives.ps1` | `Win32_LogicalDisk` (fixed disks) | Marks the system drive |
| `known-folders.ps1` | .NET special folders + the user's Downloads location | Follows moved folders (e.g. OneDrive Desktop / Documents) |
| `recycle-bin.ps1` | `SHQueryRecycleBin` | Size + item count, all drives |
| `startup-items.ps1` | HKCU/HKLM `Run` (+ WOW6432Node), both Startup folders, `StartupApproved` | Odd first byte = disabled (Task Manager's flag) |
| `power-plans.ps1` | `Win32_PowerPlan`, falling back to `powercfg /list` | |

### Data folder (`src/server/appData.ts`, `settings/`, `log/`)
- **Folder:** `%APPDATA%\ComputerOptimizer`, or the `CO_DATA_DIR` override (see `.env.example`). Tests and Playwright use a temp folder.
- **`settings.json`:**
  - The schema is in `src/lib/settingsSchema.ts`; defaults and limits are in `config/settings_defaults.ts`.
  - **Reading is forgiving:** each invalid field falls back to its default. A file that isn't JSON is renamed to `settings.json.bad-<time>`.
  - **Writing is strict:** a partial patch, unknown keys rejected, written atomically (temp file + rename), one update at a time.
- **`activity.jsonl`:**
  - One JSON entry per line: `{ id, ts, action, target, outcome, bytes?, detail?, items?, undo? }`.
  - Appends are queued so lines never interleave.
  - Damaged lines are skipped.
  - `list({ limit, before })` returns entries newest first, with cursor paging.

### API (`src/app/api/*`)
| Route | Method | Returns |
|---|---|---|
| `/api/health` | GET | `{ ok, name, version }` |
| `/api/drives` | GET | `{ drives: Drive[] }` |
| `/api/recycle-bin` | GET | `{ bytes, items }` (info only) |
| `/api/settings` | GET / PUT | Settings; PUT takes a partial patch (token required) |
| `/api/activity` | GET | `{ entries, nextBefore }`; `?limit=&before=` |

- Every route uses `handle()` (`src/server/http.ts`), which marks the response as per-request and sends `Cache-Control: no-store`.
- Errors map to `400 invalid-input` / `400 invalid-json`, `502 platform-failed`, and `500 internal`. Messages come from `SERVER_TEXT`.
- `src/server/services.ts` keeps one platform, settings store and activity log per process.

### Config added
- `config/app_config.ts`: `SESSION_TOKEN_*`, `DATA_DIR_ENV`, `DATA_FILES`, `SECURITY`, `API_ROUTES`, `PLATFORM`, `ACTIVITY`.
- `config/cleanup_config.ts`: `PATH_GUARD`.
- `config/settings_defaults.ts`: defaults, options and limits.
- `config/ui_text.ts`: `SERVER_TEXT`, `GUARD_REASON_TEXT`, and the new gauge states.

### Tests
| File | Covers |
|---|---|
| `tests/unit/pathGuard.test.ts` | Every rule and reason, normalization tricks (`..`, ADS, trailing dots, UNC, `\\?\`), bad config entries, fake-fs disk checks, and the real fixture tree including the junction. **100% coverage.** |
| `tests/unit/security.test.ts` | `checkRequest` matrix (rebinding, origins, fetch-site, tokens), the token source, and `proxy()` with real `NextRequest`s |
| `tests/unit/recycle.test.ts` | Moved / blocked / missing / duplicate / batch retry / failed / in-use, plus the activity entry. Uses a fake bin folder, never the real Recycle Bin. An **opt-in** test (`CO_TEST_REAL_RECYCLE=1`) sends one tiny temp file to the real Recycle Bin, to prove the helper works and doesn't glob. |
| `tests/unit/dataStores.test.ts` | Data folder, activity log (paging, concurrency, damaged lines), settings (merge, strict patch, atomic save, corrupt file, reset) |
| `tests/unit/platform.test.ts` | StartupApproved decoding, ids, caching, the PowerShell path, and that the scripts exist |
| `tests/integration/windowsPlatform.test.ts` | Runs every script against this computer, **read-only** |
| `tests/e2e/server.spec.ts` | Gauge shows real data; a forged Host gets 403; a cross-site call gets 403; PUT needs the page's token; invalid settings get 400 |

## Known Limits / Next
- Startup-item toggling and power-plan switching (with undo) come in Phase 4.
- The activity log isn't rotated. If it ever grows large, add rotation (noted for later).
- The in-use check is a heuristic: a file that can't be opened for writing (in use *or* read-only) is reported as `in-use`.
- `appInstallDir()` is `process.cwd()`, which is the repo when started with `npm start`.
