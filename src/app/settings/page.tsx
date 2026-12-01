import type { Metadata } from 'next';
import { TAB_QUERY_KEY } from '@config/ui_config';
import { SECTION_TEXT } from '@config/ui_text';
import { SectionView } from '@/components/shell/SectionView';
import { AboutView } from '@/components/settings/AboutView';
import { ActivityView } from '@/components/settings/ActivityView';
import {
  GeneralSettings,
  SafetySettings,
  ScanningSettings,
} from '@/components/settings/SettingsForms';

export const metadata: Metadata = { title: SECTION_TEXT.settings.title };

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <SectionView
      section="settings"
      requestedTab={params[TAB_QUERY_KEY]}
      content={{
        general: <GeneralSettings />,
        scanning: <ScanningSettings />,
        safety: <SafetySettings />,
        activity: <ActivityView />,
        about: <AboutView />,
      }}
    />
  );
}
