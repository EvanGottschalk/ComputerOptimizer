/**
 * Runs one of the app's own fixed .ps1 scripts and validates its JSON output.
 *
 * Safety: only scripts in PLATFORM.scriptsDir can run (the name is checked against a fixed
 * list), arguments are passed as separate argv entries (never built into a command
 * string), and powershell.exe is called by its absolute path.
 */
import { execFile } from 'node:child_process';
import path from 'node:path';
import type { z } from 'zod';
import { PLATFORM } from '@config/app_config';

export const SCRIPTS = [
  'drives',
  'known-folders',
  'recycle-bin',
  'startup-items',
  'power-plans',
  'processes',
  'set-startup-approved',
] as const;
export type ScriptName = (typeof SCRIPTS)[number];

export class PlatformError extends Error {
  constructor(
    message: string,
    readonly script: ScriptName,
  ) {
    super(message);
    this.name = 'PlatformError';
  }
}

export function powershellPath(env: Record<string, string | undefined> = process.env): string {
  const systemRoot = env.SystemRoot ?? env.SYSTEMROOT ?? PLATFORM.defaultSystemRoot;
  return path.win32.join(systemRoot, ...PLATFORM.powershellRelPath.split('/'));
}

/** Switches the active power plan. `guid` must already be validated against the list. */
export function setActivePowerPlan(guid: string): Promise<void> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(guid)) {
    return Promise.reject(new PlatformError('Refused: not a plan id', 'power-plans'));
  }
  const env = process.env;
  const systemRoot = env.SystemRoot ?? env.SYSTEMROOT ?? PLATFORM.defaultSystemRoot;
  const powercfg = path.win32.join(systemRoot, ...PLATFORM.powercfgRelPath.split('/'));
  return new Promise((resolve, reject) => {
    execFile(
      powercfg,
      ['/setactive', guid],
      { timeout: PLATFORM.scriptTimeoutMs, windowsHide: true },
      (error, _stdout, stderr) =>
        error
          ? reject(new PlatformError(String(stderr).trim() || error.message, 'power-plans'))
          : resolve(),
    );
  });
}

export function scriptPath(name: ScriptName): string {
  return path.join(process.cwd(), ...PLATFORM.scriptsDir.split('/'), `${name}.ps1`);
}

export function runPowerShell<T extends z.ZodType>(
  name: ScriptName,
  schema: T,
  args: string[] = [],
): Promise<z.infer<T>> {
  if (!SCRIPTS.includes(name)) {
    return Promise.reject(new PlatformError(`Unknown script`, name));
  }
  const argv = [
    '-NoProfile',
    '-NonInteractive',
    // Only for this one process: lets the app's own unsigned scripts run without
    // changing the computer's execution policy.
    '-ExecutionPolicy',
    'Bypass',
    '-File',
    scriptPath(name),
    ...args,
  ];
  return new Promise((resolve, reject) => {
    execFile(
      powershellPath(),
      argv,
      {
        timeout: PLATFORM.scriptTimeoutMs,
        maxBuffer: PLATFORM.maxOutputBytes,
        windowsHide: true,
        encoding: 'utf8',
      },
      (error, stdout, stderr) => {
        if (error) {
          reject(new PlatformError(stderr.trim() || error.message, name));
          return;
        }
        let json: unknown;
        try {
          json = JSON.parse(stdout.replace(/^﻿/, ''));
        } catch {
          reject(new PlatformError('Output was not JSON', name));
          return;
        }
        const parsed = schema.safeParse(json);
        if (!parsed.success) {
          reject(new PlatformError(`Unexpected output: ${parsed.error.message}`, name));
          return;
        }
        resolve(parsed.data);
      },
    );
  });
}
