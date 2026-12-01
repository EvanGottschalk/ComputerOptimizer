import Link from 'next/link';
import { HOME_SECTION, SECTIONS } from '@config/ui_config';
import { ERROR_PAGE_TEXT } from '@config/ui_text';
import { PageContainer } from '@/components/shell/PageContainer';
import { EmptyState } from '@/components/ui/EmptyState';

export default function NotFound() {
  return (
    <PageContainer>
      <EmptyState
        icon="info"
        title={ERROR_PAGE_TEXT.notFoundTitle}
        body={ERROR_PAGE_TEXT.notFoundBody}
        action={
          <Link
            href={SECTIONS[HOME_SECTION].href}
            className="inline-flex h-10 items-center rounded-control bg-accent px-4 text-sm font-medium text-accent-ink hover:bg-accent-hover"
          >
            {ERROR_PAGE_TEXT.home}
          </Link>
        }
      />
    </PageContainer>
  );
}
