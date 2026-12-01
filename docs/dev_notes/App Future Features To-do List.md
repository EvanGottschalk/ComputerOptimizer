# App Future Features To-do List

*Last updated: 2026-11-30. These ideas were deliberately kept out of V1 (see `Plans/1 - Initial Development Plan.md`).*

## Clean Up
- [ ] **Duplicate file finder:** group by size, then by partial hash, then by full hash. Keep-one suggestions.
- [ ] **Similar photo finder** (perceptual hashing).
- [ ] **Installed apps list** with size and last-used date, plus a link to the Windows uninstaller (never a silent uninstall).
- [ ] **Windows Update / Delivery Optimization cache** cleanup (requires admin; launch an elevated helper).
- [ ] Per-browser deep cache options (code cache, GPU cache, service-worker cache).
- [ ] Scan history: compare "this scan vs. last month" to show what grew.
- [ ] Restore from the Recycle Bin directly inside the app.
- [ ] Empty the Recycle Bin from inside the app (irreversible, so it needs a typed confirmation). V1 shows it as info only.

## Speed Up
- [ ] Startup impact measured from boot logs (Event Viewer) instead of estimated.
- [ ] Scheduled tasks viewer (info only, then reversible disable).
- [ ] Background apps / tray apps overview.
- [ ] Optional "visual effects for performance" toggle (reversible).
- [ ] Drive health (SMART) and SSD TRIM status, info only.

## App-Wide
- [ ] **macOS and Linux** platform adapters.
- [ ] Package as a **single executable** / tray app (no Node install required).
- [ ] Scheduled scans and a "reclaimable space" notification.
- [ ] Optional elevated mode with a clear per-action admin prompt.
- [ ] Export a scan report (CSV / HTML).
- [ ] Localization (the strings already live in `config/ui_text.ts`).
- [ ] Rotate / trim `activity.jsonl` once it grows large (it's append-only and unbounded in V1).
- [ ] Large files: "Open containing folder" per row (opens Explorer at the file).
- [ ] Detect OneDrive "online-only" files (they report full size but use no disk) and leave them out of Large files.
- [ ] Remember the last scan on disk, so it survives an app restart.
- [ ] Startup apps: Task Manager-style "impact" (needs boot tracing / admin rights).
- [ ] Processes: show the owner (user) column (needs admin rights or a slow lookup).
