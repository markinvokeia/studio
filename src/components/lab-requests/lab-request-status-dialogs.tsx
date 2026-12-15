'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { ConfirmActionDialog } from '@/components/ui/confirm-action-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

import type { LabClarificationReason } from '@/lib/types';

export const LAB_CLARIFICATION_REASONS: LabClarificationReason[] = ['missing_scan', 'missing_indications', 'missing_data', 'missing_payer', 'other'];

interface ClarifyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Los que ya tiene, para corregirlos. */
  initialReason?: LabClarificationReason | null;
  initialNote?: string | null;
  isPending: boolean;
  onConfirm: (data: { reason: LabClarificationReason; note: string }) => void;
}

/** Pedir aclaración: motivo (sin elegir de antemano) y detalle, obligatorio con «Otro motivo». */
export function LabRequestClarifyDialog({ open, onOpenChange, initialReason, initialNote, isPending, onConfirm }: ClarifyDialogProps) {
  const t = useTranslations('LabRequestsPage.detail');
  const tReason = useTranslations('LabRequestsPage.reason');
  const [reason, setReason] = React.useState<LabClarificationReason | ''>('');
  const [note, setNote] = React.useState('');
  const [showErrors, setShowErrors] = React.useState(false);

  // Cada vez que se abre arranca con lo guardado, no con lo que quedó escrito antes.
  const [wasOpen, setWasOpen] = React.useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) { setReason(initialReason ?? ''); setNote(initialNote ?? ''); setShowErrors(false); }
  }

  const noteRequired = reason === 'other';
  const reasonInvalid = showErrors && !reason;
  const noteInvalid = showErrors && noteRequired && !note.trim();

  const submit = () => {
    if (!reason || (noteRequired && !note.trim())) { setShowErrors(true); return; }
    onConfirm({ reason, note });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!isPending) onOpenChange(next); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('clarifyTitle')}</DialogTitle>
          <DialogDescription>{t('clarifyDescription')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 px-6 py-4">
          <div className="space-y-1.5">
            <Label htmlFor="lab-clarify-reason">{t('reason')}</Label>
            <Select value={reason} onValueChange={(v) => { if (v) { setReason(v as LabClarificationReason); setShowErrors(false); } }} disabled={isPending}>
              <SelectTrigger id="lab-clarify-reason" aria-invalid={reasonInvalid || undefined} aria-describedby={reasonInvalid ? 'lab-clarify-reason-error' : undefined}>
                <SelectValue placeholder={t('reasonPick')} />
              </SelectTrigger>
              <SelectContent>{LAB_CLARIFICATION_REASONS.map((r) => <SelectItem key={r} value={r}>{tReason(r)}</SelectItem>)}</SelectContent>
            </Select>
            {reasonInvalid && <p id="lab-clarify-reason-error" role="alert" className="text-sm text-destructive">{t('reasonRequired')}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lab-clarify-note">{t(noteRequired ? 'note' : 'noteOptional')}</Label>
            <Textarea id="lab-clarify-note" rows={3} value={note} aria-required={noteRequired || undefined} aria-invalid={noteInvalid || undefined} aria-describedby={noteInvalid ? 'lab-clarify-note-error' : undefined} onChange={(e) => setNote(e.target.value)} disabled={isPending} />
            {noteInvalid && <p id="lab-clarify-note-error" role="alert" className="text-sm text-destructive">{t('noteRequired')}</p>}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>{t('back')}</Button>
          <Button onClick={submit} loading={isPending}>{t('clarifyConfirm')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface CancelDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  requestNumber: string;
  isPending: boolean;
  onConfirm: (note: string) => void;
}

/** Cancelar la solicitud, con motivo obligatorio. */
export function LabRequestCancelDialog({ open, onOpenChange, requestNumber, isPending, onConfirm }: CancelDialogProps) {
  const t = useTranslations('LabRequestsPage.detail');
  const [note, setNote] = React.useState('');
  const [invalid, setInvalid] = React.useState(false);

  const [wasOpen, setWasOpen] = React.useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) { setNote(''); setInvalid(false); }
  }

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('cancelTitle')}
      description={t('cancelDescription', { number: requestNumber })}
      cancelLabel={t('back')}
      confirmLabel={t('cancelConfirm')}
      onConfirm={() => {
        if (!note.trim()) { setInvalid(true); return; }
        onConfirm(note);
      }}
      isPending={isPending}
    >
      <div className="space-y-1.5 px-6 pb-4">
        <Label htmlFor="lab-cancel-note">{t('cancelReason')}</Label>
        <Textarea id="lab-cancel-note" rows={3} value={note} aria-invalid={invalid || undefined} onChange={(e) => { setNote(e.target.value); setInvalid(false); }} disabled={isPending} />
        {invalid && <p role="alert" className="text-sm text-destructive">{t('cancelReasonRequired')}</p>}
      </div>
    </ConfirmActionDialog>
  );
}
