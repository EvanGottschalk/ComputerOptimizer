# 4 - Speed Up

*Built in Phase 4 (2026-12-01). Plan: `Plans/1 - Initial Development Plan.md`. It builds on `2 - Safety Core and Local Server.md`.*

## What It Is (for users)

Find what slows the computer down, and fix it. Every change can be undone, except closing a running app (which always asks first).

- **Overview**
  - **Right now:** processor %, memory % (used of total), free space on the system drive, and time since the last restart. These refresh every 2 seconds while the page is visible.
  - **Worth doing:** a short list of fixes, each with a button that goes straight to the fix:

  | Quick win | When | Button |
  |---|---|---|
  | System drive nearly full | Less than 15% free | Open Clean up |
  | Safe-to-remove files | The last scan found 1 GB+ of Safe items | Review safe items (opens Clean up with the review panel already open) |
  | Many startup apps | 8 or more start with Windows | Review startup apps |
  | An app working hard | An app you can close uses 25%+ processor or 2 GB+ memory | Open Processes |
  | Power saver is on | The Power saver plan is active | Switch to Balanced (with Undo) |
  | Restart | Running 7+ days | (advice only) |

  - **Power plan:** the computer's plans, with the active one marked. **Use this plan** switches instantly, with Undo in the notification.
- **Startup apps**
  - Every app that starts with Windows: from the Run registry keys and both Startup folders, with publisher, command and where it's started from.
  - The switch turns an app on or off exactly the way Task Manager does: the app stays installed and can still be opened. A notification offers **Undo**.
  - Apps installed for all users show a lock and can't be switched: that needs administrator rights, which V1 doesn't use.
- **Processes**
  - The 60 busiest running programs: processor % and memory, refreshed every 4 seconds.
  - **A program running as several processes takes one line** (e.g. a browser's many helpers), with processor and memory summed and "N processes" in the Process ID column. The arrow beside the name expands it to show each process with its own figures; it stays open as the list refreshes. Search finds a program by any of its process IDs.
  - **End task** appears only for apps you started. Windows' own parts, security software, the desktop, and ComputerOptimizer itself never get it.
    - On a grouped line it ends **all** that program's processes ("End all 12 brave processes?"). It's offered only when every one of them may be ended. Each process inside also has its own End task.
  - Ending asks first (focus on Cancel). The dialog says it can't be undone, and warns that ending the browser closes this page.
  - Buttons show the pointing-hand cursor (all `Button`s do, app-wide).

## How It Works (technical)

### Readings (`src/server/speedup/snapshot.ts`)
- They come from Node itself, with no PowerShell:
  - CPU is the busy share between two `os.cpus()` samples. It uses the previous call's sample when it's under 10 seconds old, otherwise it samples over 300 ms.
  - Memory is `os.totalmem()` minus `os.freemem()`.
  - The system drive is `fs.statfs`.
  - Uptime is `os.uptime()`.
- It's cheap enough to poll every 2 seconds.

### Processes (`processes.ts`, `scripts/processes.ps1`)
- `Get-Process` (≈20 ms, plus PowerShell start-up) returns pid, name, total CPU seconds, working set, session id, and this user's session.
- `createCpuTracker()` turns successive readings into % of the whole computer (CPU seconds used ÷ elapsed ÷ cores). The first reading shows "Measuring…".
- **`canEnd`** allows a process only if:
  - it's in this user's session (not session 0)
  - it's not on `PROCESSES.criticalNames` (Windows, Defender and other security software, the shell)
  - it's not one of the app's own processes: the server and its parent, plus the launcher pids passed as `CO_PROTECTED_PIDS`
- **Grouping** (`src/lib/processGroups.ts`, shared by server and page): `groupProcesses()` groups by lowercase name, sums CPU (null until any is measured) and memory, and sets the group's `canEnd` only if every process has it. The server limits the list to `PROCESSES.maxGroups` **programs** (never cutting a program's processes in half), and the page shows each group as a `DataTable` row with sub-rows.
- **`endProcess(pid, name)`** re-reads the list first. If the pid now belongs to a different program (pids are reused), or isn't allowed, nothing happens. Otherwise it calls `process.kill(pid)` and logs it.
- **`endProcessGroup(pids, name)`** does the same checks for each pid against one fresh listing, and returns counts per outcome. Ending a program's main process often closes its helpers first, so a pid that's already gone (`ESRCH`) counts as "gone", not "failed". It logs one activity entry for the program.

### Startup apps (`changes.ts`, `scripts/startup-items.ps1`, `scripts/set-startup-approved.ps1`)
- Listing returns each item's StartupApproved key (`Run` / `Run32` / `StartupFolder`), its current flag bytes, and its publisher (the program's or shortcut target's `CompanyName`).
- **Toggling** writes Task Manager's 12-byte flag under **HKCU only**: `02 …` = on, `03 …` + FILETIME = off. The Run entry or shortcut is never touched.
  - The script refuses any key but those three and any flag that isn't 12 bytes.
  - Arguments are passed **base64-encoded**, so an app named like `-Force` can't be read as a parameter. This was tested for real with a name starting with `-` and containing quotes; the registry ended exactly as it started.
- The previous flag bytes are stored in the activity entry's `undo` data. Undo writes them back exactly, or removes the flag if there was none.

### Power plans
- Plans come from `Win32_PowerPlan` (falling back to `powercfg /list`).
- Switching runs `%SystemRoot%\System32\powercfg.exe /setactive <guid>`, only for a GUID Windows listed. The previous plan is stored for undo.

### Undo (`undoChange`, `POST /api/activity/:id/undo`)
- Only entries with `undo` data can be undone, and **each only once**. The undo is itself logged, with `undoOf` pointing at the original.
- `ActivityLog` gained `get(id)` and `undoneIds()`.

### API
| Method | Route | Does |
|---|---|---|
| GET | `/api/system/snapshot` | Readings |
| GET | `/api/processes` | Busiest processes, with `canEnd` |
| POST | `/api/processes/:pid/end` | `{ name }` → ended / 403 not allowed / 404 gone / 409 failed |
| POST | `/api/processes/end-group` | `{ name, pids }` → `{ counts }` when at least one ended; otherwise 409 / 403 / 404 like above |
| GET | `/api/startup` | Startup apps |
| POST | `/api/startup/:id/toggle` | `{ enabled }` → `{ activityId }` (403 for machine-wide apps) |
| GET / POST | `/api/power` | Plans / switch `{ guid }` → `{ activityId }` |
| GET | `/api/speedup/recommendations` | Quick wins (each source optional) |
| POST | `/api/activity/:id/undo` | Undo a reversible change |

### UI (`src/components/speedup/`)
| File | Role |
|---|---|
| `SpeedUpOverview.tsx` | Readings, Quick wins, power plans |
| `StartupView.tsx` | Table with `Switch`es (new `src/components/ui/Switch.tsx`, `role="switch"`) |
| `ProcessesView.tsx` | Live table + End task confirm |
| `useUndoableChange.ts` | Runs a change, then shows a toast with **Undo** |
| `src/hooks/usePolling.ts` | Polls while the page is visible and refreshes on return |

All copy is in `SPEEDUP_TEXT`. Rules and thresholds are in `config/speedup_config.ts`. Layout is in `SPEEDUP_UI`.

### Tests
- **`tests/unit/speedup.test.ts`** (fake Windows):
  - the flag bytes and FILETIME
  - toggle and exact undo, undo only once, admin / unknown / no-op refusals
  - power switch and undo
  - `canEnd` rules and own pids
  - CPU % maths
  - `endProcess` (a reused pid is refused; failures are logged)
  - every Quick win rule
  - CPU sampling
- **`tests/integration/windowsPlatform.test.ts`:** real process list and startup items (read-only). **Opt-in** (`CO_TEST_REAL_STARTUP=1`): writes and removes a flag for a made-up name. It always cleans up, in a `finally`.
- **`tests/e2e/speedup.spec.ts`** is read-only: readings, quick wins and plans show; machine-wide switches are disabled; Windows processes have no End task; End task asks first (the test then cancels).

## Known Limits / Next
- Startup "impact" (Task Manager's High/Medium/Low) isn't shown. Windows measures it with tracing that needs admin rights.
- The process list shows memory as the working set, close to (but not exactly) Task Manager's "Memory" column.
- Processes started by other users in the same session (rare) may offer End task. Windows then refuses, and the app reports it.
