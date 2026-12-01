import type { Metadata } from 'next';
import { CLEANUP_UI, TAB_QUERY_KEY } from '@config/ui_config';
import { SECTION_TEXT } from '@config/ui_text';
import { CleanUpProvider } from '@/components/cleanup/CleanUpContext';
import { CleanUpOverview } from '@/components/cleanup/CleanUpOverview';
import { ExploreView } from '@/components/cleanup/ExploreView';
import { LargeFilesView } from '@/components/cleanup/LargeFilesView';
import { ScanControls } from '@/components/cleanup/ScanControls';
import { SectionView } from '@/components/shell/SectionView';

export const metadata: Metadata = { title: SECTION_TEXT.cleanUp.title };

export default async function CleanUpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const location = params[CLEANUP_UI.locationQueryKey];
  return (
    <CleanUpProvider
      autoReviewSafe={params[CLEANUP_UI.reviewQueryKey] === CLEANUP_UI.reviewSafeValue}
    >
      <SectionView
        section="cleanUp"
        requestedTab={params[TAB_QUERY_KEY]}
        actions={<ScanControls />}
        content={{
          overview: <CleanUpOverview />,
          explore: <ExploreView />,
          'large-files': (
            <LargeFilesView location={typeof location === 'string' ? location : null} />
          ),
        }}
      />
    </CleanUpProvider>
  );
}
