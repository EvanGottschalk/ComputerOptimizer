'use client';

/**
 * The user's settings for every screen. The root layout reads them on the server, so the first
 * render already has the right theme and size units. Changes are saved through the API and
 * applied at once: the theme on <html>, the size units in every formatted size.
 */
import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { API_ROUTES } from '@config/app_config';
import { api } from '@/lib/apiClient';
import { setSizeUnits } from '@/lib/format';
import type { Settings, SettingsPatch } from '@/lib/settingsSchema';
import { applyTheme, SYSTEM_THEME_QUERY } from '@/lib/themeScript';

interface SettingsState {
  settings: Settings;
  /** Saves a partial change. Throws ApiError (with the server's message) if refused. */
  update: (patch: SettingsPatch) => Promise<Settings>;
  reset: () => Promise<Settings>;
}

const SettingsContext = createContext<SettingsState | null>(null);

export function useSettings(): SettingsState {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}

export function SettingsProvider({
  initial,
  children,
}: {
  initial: Settings;
  children: ReactNode;
}) {
  const [settings, setSettings] = useState(initial);
  // Set before children render, so every size on this render uses the chosen units.
  setSizeUnits(settings.general.sizeUnits);

  const pref = settings.general.theme;
  useEffect(() => {
    applyTheme(pref);
    if (pref !== 'system') return;
    const media = window.matchMedia(SYSTEM_THEME_QUERY);
    const onChange = () => applyTheme(pref);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [pref]);

  const update = useCallback(async (patch: SettingsPatch) => {
    const next = await api.put<Settings>(API_ROUTES.settings, patch);
    setSettings(next);
    return next;
  }, []);

  const reset = useCallback(async () => {
    const next = await api.post<Settings>(API_ROUTES.settingsReset);
    setSettings(next);
    return next;
  }, []);

  const value = useMemo(() => ({ settings, update, reset }), [settings, update, reset]);

  return (
    <SettingsContext.Provider value={value}>
      {/* Remount on a units change, so every size on screen is redrawn in the new units. */}
      <Fragment key={settings.general.sizeUnits}>{children}</Fragment>
    </SettingsContext.Provider>
  );
}
