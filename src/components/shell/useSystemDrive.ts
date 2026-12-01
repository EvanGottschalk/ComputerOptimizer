'use client';

import { useEffect, useState } from 'react';
import { API_ROUTES } from '@config/app_config';
import { api } from '@/lib/apiClient';
import type { DriveUsage } from './DriveGauge';

interface DrivesResponse {
  drives: { mount: string; totalBytes: number; freeBytes: number; isSystem: boolean }[];
}

export type SystemDriveState =
  { status: 'loading' } | { status: 'ready'; usage: DriveUsage } | { status: 'unavailable' };

/** Usage of the drive Windows is installed on, read once when the app loads. */
export function useSystemDrive(): SystemDriveState {
  const [state, setState] = useState<SystemDriveState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    api
      .get<DrivesResponse>(API_ROUTES.drives)
      .then(({ drives }) => {
        const drive = drives.find((d) => d.isSystem) ?? drives[0];
        if (cancelled) return;
        setState(
          drive
            ? {
                status: 'ready',
                usage: {
                  drive: drive.mount,
                  totalBytes: drive.totalBytes,
                  usedBytes: drive.totalBytes - drive.freeBytes,
                },
              }
            : { status: 'unavailable' },
        );
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'unavailable' });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
