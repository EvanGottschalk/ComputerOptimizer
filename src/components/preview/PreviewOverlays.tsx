'use client';

import { useState } from 'react';
import { PREVIEW_DRAWER_ITEMS } from '@config/ui_preview_samples';
import { PREVIEW_TEXT } from '@config/ui_text';
import { formatBytes } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { SafetyBadge } from '@/components/ui/SafetyBadge';
import { useToast } from '@/components/ui/Toast';

export function PreviewOverlays() {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const toast = useToast();
  const total = PREVIEW_DRAWER_ITEMS.reduce((n, r) => n + r.bytes, 0);

  const showToast = () =>
    toast({
      message: PREVIEW_TEXT.toastMessage,
      tone: 'success',
      action: {
        label: PREVIEW_TEXT.toastAction,
        onClick: () => toast({ message: PREVIEW_TEXT.toastUndone }),
      },
    });

  return (
    <div className="flex flex-wrap gap-3">
      <Button onClick={() => setConfirmOpen(true)}>{PREVIEW_TEXT.openConfirm}</Button>
      <Button onClick={() => setDrawerOpen(true)}>{PREVIEW_TEXT.openDrawer}</Button>
      <Button onClick={showToast}>{PREVIEW_TEXT.showToast}</Button>

      <ConfirmDialog
        open={confirmOpen}
        title={PREVIEW_TEXT.confirmTitle}
        body={PREVIEW_TEXT.confirmBody}
        confirmLabel={PREVIEW_TEXT.confirmAction}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          showToast();
        }}
      />

      <Drawer
        open={drawerOpen}
        title={PREVIEW_TEXT.drawerTitle}
        onClose={() => setDrawerOpen(false)}
        footer={
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted">{PREVIEW_TEXT.drawerFooter(formatBytes(total))}</p>
            <Button variant="primary" onClick={() => setDrawerOpen(false)}>
              {PREVIEW_TEXT.confirmAction}
            </Button>
          </div>
        }
      >
        <ul className="divide-y divide-line">
          {PREVIEW_DRAWER_ITEMS.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm text-ink">{item.name}</p>
                <p className="truncate font-mono text-xs text-faint">{item.location}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="text-sm text-muted">{formatBytes(item.bytes)}</span>
                <SafetyBadge safety={item.safety} />
              </div>
            </li>
          ))}
        </ul>
      </Drawer>
    </div>
  );
}
