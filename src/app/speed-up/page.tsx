import type { Metadata } from 'next';
import { TAB_QUERY_KEY } from '@config/ui_config';
import { SECTION_TEXT } from '@config/ui_text';
import { SectionView } from '@/components/shell/SectionView';
import { ProcessesView } from '@/components/speedup/ProcessesView';
import { SpeedUpOverview } from '@/components/speedup/SpeedUpOverview';
import { StartupView } from '@/components/speedup/StartupView';

export const metadata: Metadata = { title: SECTION_TEXT.speedUp.title };

export default async function SpeedUpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <SectionView
      section="speedUp"
      requestedTab={params[TAB_QUERY_KEY]}
      content={{
        overview: <SpeedUpOverview />,
        startup: <StartupView />,
        processes: <ProcessesView />,
      }}
    />
  );
}
