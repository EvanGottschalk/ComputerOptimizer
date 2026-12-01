# 5 - Settings

*Built in Phase 5 (2026-12-01). Plan: `Plans/1 - Initial Development Plan.md`.*

## What It Is (for users)

Choose how the app looks, what it scans, and what it must never touch. Every change is saved as soon as you make it (a short "Saved." note confirms it), and takes effect straight away.

- **General**
  - **Theme:** Dark (default), Light, or Match Windows (follows Windows' light/dark setting, live).
  - **Size units:** like Windows (1 GB = 1,024 MB) or like drive makers (1,000 MB). Every size on screen changes at once.
  - **Open the browser when the app starts:** read by `npm start` on its next launch.
- **Scanning**
  - **What to scan by default:** folders, or empty for your user folder. They must exist.
  - **Folders to skip:** never read, never suggested.
  - **Large file size** (MB) and **old download age** (days), each within sensible limits. They save when you leave the field.
  - Changing any of these marks the current scan as out of date. Clean up then shows a reminder with **Scan again**.
- **Safety**
  - **Your protected folders:** nothing inside them is ever moved. This applies immediately, even to a scan already on screen.
  - **Confirmation:**
    - *Standard* confirms with one click.
    - *Strict* asks you to type "move" before moving any of your own (Review) files.
  - **Always protected:** the built-in list (locations, names, file types), read-only.
- **Activity**
  - Everything the app changed, newest first: when, what, how much was freed, and the result.
  - **Undo** appears on changes that can still be undone (startup apps, power plans). Undone entries are marked.
  - Cleanups expand to show each item and why any weren't moved. Moved files are in the Recycle Bin.
  - **Show older** loads more.
- **About**
  - Version, where settings and history are stored, and where the app runs from.
  - **Reset settings** (confirm dialog) restores every default and keeps the history. It's recorded in Activity.

Folder fields accept a full path (`C:\Users\You\Videos\Old`, forward slashes fine, spaces trimmed). Anything else gets a clear message, e.g. *"Videos" is not a full folder path on this computer*.

## How It Works (technical)

### Settings everywhere (`src/components/shell/SettingsProvider.tsx`)
- **The root layout reads the saved settings on the server** (`services().settings.load()`, rendered per request). So:
  - `<html data-theme>` is already right for Dark / Light: no flash, no browser storage.
  - For "Match Windows", a tiny pre-paint script (`themeInitScript(pref)`) resolves it from `prefers-color-scheme`.
- **`SettingsProvider`** (inside `AppShell`) holds the settings for all screens. `update(patch)` → `PUT /api/settings`; `reset()` → `POST /api/settings/reset`.
  - It applies the theme to `<html>`, and follows Windows' setting live when "Match Windows" is chosen.
  - It sets the size units for `formatBytes` (`setSizeUnits`) and remounts the page content when they change, so every size redraws.
- The design preview's theme switch only previews now; it saves nothing. (Before Phase 5 it stored the theme in localStorage; that's gone.)

### Server
| Route | Does |
|---|---|
| `PUT /api/settings` | Partial patch (zod-validated, strict keys). Folder lists are checked and tidied by `src/server/settings/folders.ts`: full local paths only, scan locations must exist, de-duplicated case-insensitively. Problems → 400 with a plain message. |
| `POST /api/settings/reset` | Defaults + an activity entry `settings-reset` |
| `GET /api/about` | Version, data folder, install folder, and the built-in protected list (from `PATH_GUARD` + the environment, de-duplicated case-insensitively) |
| `GET /api/activity` | Each entry now has `undone` and `canUndo`. Undo data stays on the server. |

- **Out-of-date scans:** `isStale(scan, settings)` (`src/server/scan/views.ts`) compares what the scan used (large-file size, old-download age, skipped folders, protected folders) with today's settings. `GET /api/scan` and `GET /api/scan/:id` return `stale`.
- **Protected folders apply at once:** `POST /api/scan/:id/clean` builds **today's** guard (`guardContextFor`), not the one from scan time.
- **Launcher:** `scripts/launch.ts` reads `general.autoOpenBrowser` from `settings.json` (honouring `CO_DATA_DIR`). Anything unreadable means the default.
- **"Include hidden files" was removed.** Node can't see Windows' hidden attribute, and AppData, where the caches live, is itself hidden, so the option couldn't do what it said. Old saved values are ignored.

### UI (`src/components/settings/`)
| File | Role |
|---|---|
| `controls.tsx` | `SettingRow`, `Choice` (radio group), `FolderList` (add/remove with server checks), `NumberField` (saves on blur/Enter, reverts if refused), and `useSave` (save + toast) |
| `SettingsForms.tsx` | General, Scanning, Safety |
| `ActivityView.tsx` | The history with Undo and per-item details |
| `AboutView.tsx` | Version, folders, Reset |

`ConfirmDialog` gained `typeToConfirm` (used by strict mode in the Review & Clean drawer). Copy is in `SETTINGS_TEXT`, layout in `SETTINGS_UI`.

### Tests
- `tests/unit/settingsPhase5.test.ts`: folder tidying and checks, out-of-date rules (including case/order-insensitive lists), theme helpers.
- `tests/unit/scan.test.ts`: a folder protected *after* the scan blocks a clean.
- `tests/e2e/settings.spec.ts` (its own Playwright project, run after the others, one test at a time, ends with Reset):
  - the theme is saved and server-rendered
  - size units change the gauge and back
  - folder checks (not a path / doesn't exist), add and remove
  - number save and refusal
  - the built-in list shows
  - Reset, which is recorded in Activity
- `tests/e2e/smoke.spec.ts` was updated: unknown tabs fall back to General's content, and the preview theme isn't saved.
