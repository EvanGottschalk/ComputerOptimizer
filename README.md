# ComputerOptimizer

Free up disk space and make a Windows PC feel faster, **without breaking anything**. It runs on your own computer and opens in your browser. Nothing is uploaded, and there's no account.

- **Clean up:** see what fills your drive (overview, folder map, largest files) and clear temporary files, caches, old downloads and big files. Everything goes to the **Recycle Bin**, never deleted outright.
- **Speed up:** live readings, quick wins, startup apps (on/off, like Task Manager), power plans, and heavy running apps. Every change can be undone, except closing an app, which always asks first.
- **Settings:** theme, size units, what to scan, your own protected folders, and the full activity history with Undo.

## Requirements

- Windows 10 or 11
- [Node.js](https://nodejs.org) 22.12 or newer

## Run it

```bash
npm install      # once
npm start        # builds if needed, starts the app, opens your browser
```

The app runs at **http://127.0.0.1:4710** and only answers this computer. Press **Ctrl+C** in the terminal to stop it.

Options: `npm start -- --no-open` (don't open the browser) and `npm start -- --rebuild` (force a fresh build). `npm run dev` runs with hot reload for development. Use `npm start` for real scans: dev mode is much slower and uses far more memory on big folders.

## What it will never touch

- Windows, Program Files and ProgramData, and other users' files.
- Browser passwords, cookies and history; keys, wallets and password files.
- Apps' own data in AppData (only known caches there are offered).
- Anything reached through a shortcut link, and ComputerOptimizer's own files.
- Folders you add in **Settings › Safety**.

It never needs administrator rights, and never deletes permanently. Every change is listed in **Settings › Activity**.

## Where things are kept

Settings and the activity history live in `%APPDATA%\ComputerOptimizer` (`settings.json`, `activity.jsonl`). To use another folder, set `CO_DATA_DIR` (see `.env.example`). No other configuration is needed.

## For developers

- `npm test` / `npm run test:coverage`: unit and integration tests. The safety core must stay at 100% coverage.
- `npm run test:e2e`: browser tests, including accessibility checks. The server starts and stops automatically; the first time, run `npx playwright install chromium`.
- `npm run lint` / `npm run typecheck` / `npm run format:check`: code quality.

Tests never change your computer, except two opt-in ones that use the real Recycle Bin or registry (see `docs/dev_notes/App Software Architecture.md` §6).

Documentation is in `docs/dev_notes`: start with `App Full Description.md`. The architecture docs and one doc per feature are in `Features/`. **All literal values live in `config/`**; components never hardcode text, colours or numbers.
