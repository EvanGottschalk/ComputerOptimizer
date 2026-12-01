'use client';

// Shown inside the app shell if a screen fails while drawing. Nothing on the computer is
// affected by such an error; the page can simply be tried again.
import { ERROR_PAGE_TEXT } from '@config/ui_text';
import { PageContainer } from '@/components/shell/PageContainer';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

export default function ScreenError({ reset }: { error: Error; reset: () => void }) {
  return (
    <PageContainer>
      <EmptyState
        icon="warning"
        title={ERROR_PAGE_TEXT.errorTitle}
        body={ERROR_PAGE_TEXT.errorBody}
        action={
          <Button variant="primary" onClick={reset}>
            {ERROR_PAGE_TEXT.retry}
          </Button>
        }
      />
    </PageContainer>
  );
}
