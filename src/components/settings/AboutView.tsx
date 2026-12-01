'use client';

/** Settings › About: version, where things are stored, and Reset settings. */
import { useEffect, useState } from 'react';
import { API_ROUTES } from '@config/app_config';
import { SETTINGS_TEXT } from '@config/ui_text';
import { api, ApiError } from '@/lib/apiClient';
import type { AboutView as About } from '@/lib/settingsTypes';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { useSettings } from '@/components/shell/SettingsProvider';
import { SettingRow } from './controls';

const t = SETTINGS_TEXT.about;

export function AboutView() {
  const { reset } = useSettings();
  const toast = useToast();
  const [about, setAbout] = useState<About | null>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    api
      .get<About>(API_ROUTES.about)
      .then(setAbout)
      .catch(() => undefined);
  }, []);

  const doReset = async () => {
    setConfirming(false);
    try {
      await reset();
      toast({ tone: 'success', message: t.resetDone });
    } catch (error) {
      toast({ tone: 'error', message: error instanceof ApiError ? error.message : String(error) });
    }
  };

  return (
    <div>
      {about && (
        <>
          <SettingRow label={t.version}>
            <p className="text-sm text-ink">
              {about.name} {about.version}
            </p>
          </SettingRow>
          <SettingRow label={t.dataDir}>
            <p className="font-mono text-xs break-all text-ink">{about.dataDir}</p>
          </SettingRow>
          <SettingRow label={t.installDir}>
            <p className="font-mono text-xs break-all text-ink">{about.installDir}</p>
          </SettingRow>
        </>
      )}
      <SettingRow label={t.reset} description={t.resetDescription}>
        <Button variant="danger" onClick={() => setConfirming(true)}>
          {t.reset}
        </Button>
      </SettingRow>
      <ConfirmDialog
        open={confirming}
        title={t.resetConfirmTitle}
        body={t.resetConfirmBody}
        confirmLabel={t.reset}
        tone="danger"
        onConfirm={doReset}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
