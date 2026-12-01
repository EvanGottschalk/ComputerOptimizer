import type { Metadata } from 'next';
import { TAB_QUERY_KEY } from '@config/ui_config';
import { SECTION_TEXT } from '@config/ui_text';
import { SectionView } from '@/components/shell/SectionView';
import { Button } from '@/components/ui/Button';

const text = SECTION_TEXT.cleanUp;

export const metadata: Metadata = { title: text.title };

export default async function CleanUpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <SectionView
      section="cleanUp"
      requestedTab={params[TAB_QUERY_KEY]}
      actions={
        <>
          <p className="text-xs text-faint">{text.primaryActionUnavailable}</p>
          <Button variant="primary" icon="scan" disabled>
            {text.primaryAction}
          </Button>
        </>
      }
    />
  );
}
