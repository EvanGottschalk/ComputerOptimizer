# 3 - Clean Up

*Built in Phase 3 (2026-11-30). Plan: `Plans/1 - Initial Development Plan.md`. It builds on `2 - Safety Core and Local Server.md`.*

## What It Is (for users)

Find out what fills your drive, then free space safely.

1. **Scan.** Pick what to scan in the header (**Your user folder**, the default, or a whole drive) and press **Scan**.
   - Scanning only reads; nothing changes.
   - A progress panel shows the files and size counted so far and the folder being read. The header shows a progress ring, **Pause** and **Cancel scan**.
   - **Pause** holds the scan exactly where it is (the ring stops, the panel says "Paused"). The button becomes **Resume**, which carries on from the same spot. Cancel still works while paused.
   - Folders Windows won't let the app read are skipped and counted.
   - System folders (Windows, Program Files…) are not entered at all.
2. **Overview** shows the answer first:
   - "**X can be freed safely**", plus how much more is in your own files if you choose.
   - A card per drive.
   - A card per category, each with its size, item count and Safety badge:

   | Category | Safety | What's included |
   |---|---|---|
   | Temporary files | Safe | Items in your Temp folder untouched for 24 hours |
   | Browser caches | Safe | Chrome, Edge, Brave (`Cache`, `Code Cache`, `GPUCache` per profile) and Firefox (`cache2`). Never passwords, cookies or history. |
   | App caches and crash reports | Safe | npm, Yarn, pip caches; crash dumps; DirectX / NVIDIA / AMD shader caches; INetCache |
   | Installers and archives | Review | `.exe .msi .zip .7z .iso …` in Downloads and on the Desktop, unused for 7+ days |
   | Old downloads | Review | Files in Downloads not opened or changed for 90 days (Settings › Scanning) |
   | Large files | Review | Files over 500 MB (Settings › Scanning), not already counted above |
   | Recycle Bin | Info only | Size and item count. Empty it in Windows. |

   **AppData belongs to apps.** Outside the known cache folders above, nothing in `AppData` is ever suggested, and such files show as **Protected** in Large files. Examples are Docker's and WSL's virtual disks (`docker_data.vhdx`, `ext4.vhdx`) and emulator disk images: moving them would destroy an app's data. The first real scan suggested these as "Large files", which is why this rule exists.

   **Review safe items** opens every Safe item at once. A card's **Review** opens just that category. **Large files** opens its own tab.
3. **Explore** is a map of a folder.
   - Rectangles are sized by space used. Click a folder (on the map or in the list beside it) to go inside, and use the breadcrumb to go back up.
   - Folders that weren't scanned are drawn dashed, with the reason.
   - **Show the largest files here** opens Large files filtered to that folder.
4. **Large files** lists the biggest files: up to 5,000, each 10 MB or more.
   - Filter by size, type, how long since last used, and safety. You can also search.
   - Tick files, then **Review selected**. Protected files can't be ticked.
5. **Review & Clean** (a panel on the right) is the only place anything is moved:
   - It lists every item with its size, path, last use and Safety badge. Safe items start ticked; your own files don't, except files you picked in Large files.
   - **Move to Recycle Bin** asks for confirmation first. The dialog warns when your own files are included, and focus starts on **Cancel**.
   - Afterwards it shows what was freed, the counts (moved / in use / protected / already gone / failed), and why each item wasn't moved.
   - **See activity** opens the record of the run. The screens update straight away.
   - A note reminds you to close browsers when browser caches are included.

## How It Works (technical)

### Scanner (`src/server/scan/`)
- **`walker.ts`: `walk()`**
  - It's read-only: `opendir` and `lstat` only.
  - It reads up to `SCAN.concurrency` folders at once, and `SCAN.statBatch` file details at once per folder.
  - It **never follows links**: junctions report as links on Windows and are counted, not entered.
  - Unreadable folders are marked `denied`. It stops promptly when aborted.
  - **Output:**
    - one `DirNode` per folder, with own and subtree bytes/files, the newest modification time, and its 12 biggest files
    - a bounded heap of the biggest files (`LargestFiles`)
    - progress counters
- **`tree.ts`:** the node model, `aggregate()` (one backwards pass, since parents are created before children), `subtract()` after a cleanup, and the heap.
- **`categories.ts`: `createDetector()`**
  - It hooks into the walk: it keeps every file of "container" folders (caches, Temp) and collects files under Downloads / Desktop.
  - `finish()` builds the categories in priority order. An item claimed by one category is never repeated in another.
  - Temp files are judged by last **use** (opened or changed), so a file read minutes ago is left alone.
  - In the Large files list, a file is **Safe** only if a Safe suggestion actually covers it.
  - **Hard links** are counted once (by file id), so package-manager stores don't inflate totals.
  - **Every suggestion must pass `checkPath`** (the pathGuard's rules). Anything it would refuse is never suggested, and shows as Protected in Large files.
  - Containers are matched by pattern (`*` = any one folder, e.g. a browser profile). Their direct children become items, so the cache folder itself stays.
- **`scanManager.ts`:**
  - It runs one scan at a time (a new one cancels the old) and keeps the latest result in memory.
  - It emits throttled progress events.
  - `pause(id)` / `resume(id)`: a paused scan keeps `status: 'running'` with `paused: true`. The walker's `whilePaused()` hands it a promise to wait on, checked before each folder and between folder entries, so at most `concurrency` folders sit open while paused. Resume or cancel releases it. Each change emits a progress event, so the page updates at once.
  - The SSE stream sends a keep-alive comment every `SCAN.keepAliveMs` (15 s), so a long pause doesn't drop the live connection.
  - `clean(id, itemIds)` maps ids to server-known paths and calls `recycleItems` (pathGuard, then Recycle Bin), with the scan roots as allowed roots. It then removes moved items from the tree and lists.
- **`views.ts`:** converts this into JSON (`src/lib/scanTypes.ts`). Explore shows up to 40 entries per folder, plus "Smaller items".
- The context for a scan (`services.ts`) supplies the real folder locations (`knownFolders`), the Settings values, the guard context, and the excluded folders.

### API
| Method | Route | Does |
|---|---|---|
| GET | `/api/scan` | Latest scan summary, or `{ scan: null }` |
| POST | `/api/scan` | Start `{ roots? }` (default: Settings roots, else the profile). Each root must be an existing local folder. |
| GET / DELETE | `/api/scan/:id` | Summary / cancel |
| PATCH | `/api/scan/:id` | Pause / resume `{ paused }` → summary (409 if the scan already finished) |
| GET | `/api/scan/:id/events` | **SSE**: `progress` events, then `finished`, then the stream closes |
| GET | `/api/scan/:id/tree?node=` | One folder for Explore |
| GET | `/api/scan/:id/files` | The Large files list (filtered and sorted in the browser) |
| GET | `/api/scan/:id/suggestions` | Categories + Recycle Bin info |
| POST | `/api/scan/:id/clean` | `{ itemIds }` → per-item results. **Ids only, never paths.** |

### UI (`src/components/cleanup/`)
| File | Role |
|---|---|
| `CleanUpContext.tsx` | Provider: latest scan (fetched on load), SSE subscription, suggestions (re-fetched after cleanups via `version`), the review drawer |
| `ScanGate.tsx` | Shared per-tab states: invite to scan / live progress / cancelled or failed / content |
| `ScanControls.tsx` | Header: root picker, Scan / Pause–Resume / Cancel, ring. `useScanFraction` estimates progress against the drive's used space or the previous scan of the same folders, otherwise the ring turns without a percentage. |
| `ScanProgress.tsx` | The progress panel |
| `CleanUpOverview.tsx` | Headline, drives, category cards, Recycle Bin card |
| `ExploreView.tsx` | Breadcrumbs, treemap (`src/lib/treemap.ts`, squarified), size list |
| `LargeFilesView.tsx` | Filters + `DataTable` (now with `canSelectRow`) + selection footer |
| `ReviewDrawer.tsx` | Review → confirm → move → results |

All copy is in `CLEANUP_TEXT` (`config/ui_text.ts`). Layout values are in `CLEANUP_UI` (`config/ui_config.ts`). Categories, locations, file types and scanner limits are in `config/cleanup_config.ts`.

### Speed
- The launcher sets `UV_THREADPOOL_SIZE` to `LAUNCHER.fileThreads` (16). Node's default of 4 threads limits how many file details can be read at once; 16 made scanning about **2.3× faster** (measured: about 12,000 files a second on this machine's projects folder).
- A full scan of the lead's profile took **about 25 minutes** and used about 300 MB of memory in `npm start`. It covered 7.8 million files and 1.09 million folders, with no unreadable folders. Results: 10.6 GB temp, 2.1 GB browser caches, 27.7 GB app caches.
- **Dev mode (`npm run dev`) is not suitable for big scans.** React's development instrumentation tracks every async operation, and memory grew past 5 GB on the same scan. Use `npm start` for real scans.

### Tests
- `tests/unit/scan.test.ts` runs a full scan of the fixture:
  - every `safe` / `review` / `protected` / `ignored` file lands where expected
  - a fake Docker disk in AppData is Protected and can't be cleaned, even by id
  - hard links are counted once
  - the junction is never followed, and totals are exact
  - Explore drill-down works
  - cleaning updates the totals, unknown ids are refused, and a second clean reports "already gone"
  - cancellation, one-scan-at-a-time, pause / resume (and cancel while paused), and the tree helpers
- `tests/unit/treemap.test.ts`: areas are proportional, tiles stay in bounds and reasonably square.
- `tests/e2e/cleanup.spec.ts`:
  - the Scan button with live progress, and Cancel
  - the overview after a fixture scan
  - Explore drill-down and back
  - Large files filtering and selection, through to the confirm dialog (then Cancel; the real Recycle Bin is never used)
  - "Show the largest files here"
  - Pause / Resume next to Cancel (server answers simulated)

## Known Limits / Next
- OneDrive "online-only" files and **sparse** files (e.g. an emulator's 512 GB `userdata.img`) report their full size but use less disk. Node can't see those attributes, so a scan's total can exceed the drive's used space (971 GB on a 930 GB drive in the first real scan).
- Browser tests create their fixture in the home folder (`~/co-fixture-*`, removed afterwards). Temp is inside AppData, where everything non-cache is Protected, so nothing could be selected there.
- *(Resolved in Phase 5:* "Include hidden files" was dropped; "Strict" confirmation and the out-of-date scan reminder were built. See `5 - Settings.md`.)
- Scan results live in memory. Restarting the app means scanning again.
