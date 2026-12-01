'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { SIDEBAR } from '@config/ui_config';

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(SIDEBAR.changeEvent, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(SIDEBAR.changeEvent, onChange);
  };
}

const read = () => window.localStorage.getItem(SIDEBAR.collapsedStorageKey) === 'true';

/** Sidebar collapse state, remembered in localStorage. Server render is always "expanded". */
export function useSidebarCollapsed() {
  const collapsed = useSyncExternalStore(subscribe, read, () => false);
  const toggle = useCallback(() => {
    window.localStorage.setItem(SIDEBAR.collapsedStorageKey, String(!read()));
    window.dispatchEvent(new Event(SIDEBAR.changeEvent));
  }, []);
  return [collapsed, toggle] as const;
}
