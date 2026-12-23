'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { Dialog, DialogBody, DialogCancelButton, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

import { LabFamiliesList } from './lab-families-list';

import type { LabProductFamily } from '@/lib/types';

interface LabFamiliesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  families: LabProductFamily[];
  /** Vuelve a leer el catálogo. */
  onChanged: () => Promise<void>;
}

/** Las familias sin salir de la carga de un producto. La pantalla es `/lab-catalog/families`. */
export function LabFamiliesDialog({ open, onOpenChange, families, onChanged }: LabFamiliesDialogProps) {
  const t = useTranslations('LabCatalogPage.families');
  const tPage = useTranslations('LabCatalogPage');
  const [isDirty, setIsDirty] = React.useState(false);
  const [isPending, setIsPending] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={(next) => { if (next || !isPending) onOpenChange(next); }}>
      <DialogContent confirmOnClose isDirty={isDirty}>
        <DialogHeader><DialogTitle>{t('title')}</DialogTitle></DialogHeader>
        <DialogBody className="space-y-3 px-6 py-4">
          <p className="text-sm text-muted-foreground">{t('hint')}</p>
          <LabFamiliesList families={families} onChanged={onChanged} onDirtyChange={setIsDirty} onPendingChange={setIsPending} />
        </DialogBody>
        <DialogFooter><DialogCancelButton disabled={isPending}>{tPage('close')}</DialogCancelButton></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
