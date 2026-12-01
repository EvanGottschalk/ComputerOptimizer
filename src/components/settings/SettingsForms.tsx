'use client';

/** Settings › General, Scanning and Safety. Each change is saved as soon as it's made. */
import { useEffect, useState } from 'react';
import { API_ROUTES } from '@config/app_config';
import {
  CONFIRM_STRICTNESS_OPTIONS,
  SETTINGS_LIMITS,
  SIZE_UNIT_OPTIONS,
  THEME_OPTIONS,
} from '@config/settings_defaults';
import { SETTINGS_TEXT } from '@config/ui_text';
import { api } from '@/lib/apiClient';
import type { AboutView } from '@/lib/settingsTypes';
import { Switch } from '@/components/ui/Switch';
import { useSettings } from '@/components/shell/SettingsProvider';
import { Choice, FolderList, NumberField, SettingRow, useSave } from './controls';

const t = SETTINGS_TEXT;

function pick<K extends string>(keys: readonly K[], labels: Record<K, string>): Record<K, string> {
  return Object.fromEntries(keys.map((k) => [k, labels[k]])) as Record<K, string>;
}

export function GeneralSettings() {
  const { settings } = useSettings();
  const save = useSave();
  const g = settings.general;
  return (
    <div>
      <SettingRow
        label={t.general.theme.label}
        description={t.general.theme.description}
        labelId="set-theme"
      >
        <Choice
          labelledBy="set-theme"
          value={g.theme}
          options={pick(THEME_OPTIONS, t.general.theme.options)}
          onChange={(theme) => void save({ general: { theme } })}
        />
      </SettingRow>
      <SettingRow
        label={t.general.sizeUnits.label}
        description={t.general.sizeUnits.description}
        labelId="set-units"
      >
        <Choice
          labelledBy="set-units"
          value={g.sizeUnits}
          options={pick(SIZE_UNIT_OPTIONS, t.general.sizeUnits.options)}
          onChange={(sizeUnits) => void save({ general: { sizeUnits } })}
        />
      </SettingRow>
      <SettingRow label={t.general.autoOpen.label} description={t.general.autoOpen.description}>
        <Switch
          checked={g.autoOpenBrowser}
          label={t.general.autoOpen.label}
          onChange={(autoOpenBrowser) => void save({ general: { autoOpenBrowser } })}
        />
      </SettingRow>
    </div>
  );
}

export function ScanningSettings() {
  const { settings } = useSettings();
  const save = useSave();
  const s = settings.scanning;
  return (
    <div>
      <p className="mb-2 text-sm text-muted">{t.scanning.staleNote}</p>
      <SettingRow label={t.scanning.roots.label} description={t.scanning.roots.description}>
        <FolderList
          label={t.scanning.roots.label}
          folders={s.roots}
          emptyText={t.scanning.roots.empty}
          onSave={(roots) => save({ scanning: { roots } })}
        />
      </SettingRow>
      <SettingRow label={t.scanning.excluded.label} description={t.scanning.excluded.description}>
        <FolderList
          label={t.scanning.excluded.label}
          folders={s.excludedFolders}
          emptyText={t.scanning.excluded.empty}
          onSave={(excludedFolders) => save({ scanning: { excludedFolders } })}
        />
      </SettingRow>
      <SettingRow
        label={t.scanning.largeFile.label}
        description={t.scanning.largeFile.description}
        labelId="set-large"
      >
        <NumberField
          key={s.largeFileThresholdMb}
          labelledBy="set-large"
          value={s.largeFileThresholdMb}
          unit={t.scanning.largeFile.unit}
          min={SETTINGS_LIMITS.largeFileThresholdMb.min}
          max={SETTINGS_LIMITS.largeFileThresholdMb.max}
          onSave={(largeFileThresholdMb) => save({ scanning: { largeFileThresholdMb } })}
        />
      </SettingRow>
      <SettingRow
        label={t.scanning.oldDownload.label}
        description={t.scanning.oldDownload.description}
        labelId="set-old"
      >
        <NumberField
          key={s.oldDownloadDays}
          labelledBy="set-old"
          value={s.oldDownloadDays}
          unit={t.scanning.oldDownload.unit}
          min={SETTINGS_LIMITS.oldDownloadDays.min}
          max={SETTINGS_LIMITS.oldDownloadDays.max}
          onSave={(oldDownloadDays) => save({ scanning: { oldDownloadDays } })}
        />
      </SettingRow>
    </div>
  );
}

export function SafetySettings() {
  const { settings } = useSettings();
  const save = useSave();
  const [about, setAbout] = useState<AboutView | null>(null);
  useEffect(() => {
    api
      .get<AboutView>(API_ROUTES.about)
      .then(setAbout)
      .catch(() => undefined);
  }, []);
  const s = settings.safety;
  const b = t.safety.builtIn;

  return (
    <div>
      <SettingRow label={t.safety.protected.label} description={t.safety.protected.description}>
        <FolderList
          label={t.safety.protected.label}
          folders={s.protectedFolders}
          emptyText={t.safety.protected.empty}
          onSave={(protectedFolders) => save({ safety: { protectedFolders } })}
        />
      </SettingRow>
      <SettingRow
        label={t.safety.strictness.label}
        description={t.safety.strictness.description}
        labelId="set-strict"
      >
        <Choice
          labelledBy="set-strict"
          value={s.confirmStrictness}
          options={pick(CONFIRM_STRICTNESS_OPTIONS, t.safety.strictness.options)}
          onChange={(confirmStrictness) => void save({ safety: { confirmStrictness } })}
        />
      </SettingRow>
      <SettingRow label={b.label} description={b.description}>
        {about && (
          <div className="flex flex-col gap-5">
            <BuiltInList title={b.locations} items={about.protectedList.locations} mono />
            <BuiltInList title={b.names} items={about.protectedList.names} />
            <BuiltInList title={b.extensions} items={about.protectedList.extensions} />
          </div>
        )}
      </SettingRow>
    </div>
  );
}

function BuiltInList({
  title,
  items,
  mono = false,
}: {
  title: string;
  items: string[];
  mono?: boolean;
}) {
  return (
    <section>
      <h4 className="text-xs text-muted">{title}</h4>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {items.map((item) => (
          <li
            key={item}
            className={`inline-flex items-center gap-1 rounded-chip bg-protected-soft px-2 py-0.5 text-xs text-protected ${mono ? 'font-mono' : ''}`}
          >
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}
