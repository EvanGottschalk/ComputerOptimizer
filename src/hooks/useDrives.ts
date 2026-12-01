'use client';

import { useEffect, useState } from 'react';
import { API_ROUTES } from '@config/app_config';
import { api } from '@/lib/apiClient';

export interface DriveInfo {
  mount: string;
  label: string;
  totalBytes: number;
  freeBytes: number;
  isSystem: boolean;
}

/** Fixed drives on this computer (empty while loading or if Windows doesn't answer). */
export function useDrives(refreshKey: unknown = null): DriveInfo[] {
  const [drives, setDrives] = useState<DriveInfo[]>([]);
  useEffect(() => {
    let cancelled = false;
    api
      .get<{ drives: DriveInfo[] }>(API_ROUTES.drives)
      .then((res) => !cancelled && setDrives(res.drives))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);
  return drives;
}
