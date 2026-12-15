'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';

import { useAsyncAction } from '@/hooks/use-async-action';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage } from '@/lib/error-utils';
import { formatDisplayDate } from '@/lib/utils';
import { REQUEST_TIMEOUT_MS, isAbortError, isTimeoutError } from '@/services/api';
import { assignLabRequest, fetchLabResponsibles, missingFromError } from '@/services/lab-requests';

import type { LabRequestDetail, LabRequestMissing, LabWorkOrderResponsible } from '@/lib/types';

interface LabRequestAssignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: LabRequestDetail;
  onAssigned: (detail: LabRequestDetail) => void;
  /** El servidor encontró que ya no está completa. */
  onMissing: (missing: LabRequestMissing[]) => void;
  /** Cambió mientras tanto, o no se sabe si se asignó: hay que volver a cargarla. */
  onStale: () => void;
}

/** Asignar una solicitud validada a producción: un responsable por trabajo, una orden de trabajo por trabajo. */
export function LabRequestAssignDialog({ open, onOpenChange, request, onAssigned, onMissing, onStale }: LabRequestAssignDialogProps) {
  const t = useTranslations('LabRequestsPage.detail');
  const tPage = useTranslations('LabRequestsPage');
  const { toast } = useToast();

  const [people, setPeople] = React.useState<LabWorkOrderResponsible[] | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [retryKey, setRetryKey] = React.useState(0);
  const [chosen, setChosen] = React.useState<Record<string, string>>({});
  const [showErrors, setShowErrors] = React.useState(false);

  React.useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    setPeople(null);
    setLoadError(null);
    setChosen({});
    setShowErrors(false);
    fetchLabResponsibles({ signal: controller.signal })
      .then((list) => { if (!controller.signal.aborted) setPeople(list); })
      .catch((error) => { if (!isAbortError(error)) setLoadError(getErrorMessage(error)); });
    return () => controller.abort();
  }, [open, request.id, retryKey]);

  const assign = useAsyncAction(
    () => assignLabRequest(
      request.id,
      request.version,
      request.items.map((item) => ({ item_id: item.id, responsible_id: chosen[item.id] })),
      { timeoutMs: REQUEST_TIMEOUT_MS.mutation },
    ),
    {
      onSuccess: (next) => {
        onAssigned(next);
        onOpenChange(false);
        toast({ title: t('statusChanged.assigned', { number: next.request_number }) });
      },
      onError: (error) => {
        const missing = missingFromError(error);
        if (missing) onMissing(missing);
        else if (isTimeoutError(error) || (error as { status?: number }).status === 409) onStale();
        else return;
        onOpenChange(false);
      },
      errorTitle: t('assignError'),
    },
  );
  const busy = assign.isPending;

  const submit = () => {
    if (request.items.some((item) => !chosen[item.id])) { setShowErrors(true); return; }
    void assign.run();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('assignTitle')}</DialogTitle>
          <DialogDescription>{t('assignDescription', { count: request.items.length, number: request.request_number })}</DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] space-y-4 overflow-y-auto px-6 py-4">
          {loadError && (
            <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">
              <span>{loadError}</span>
              <Button size="sm" variant="outline" onClick={() => setRetryKey((k) => k + 1)}>{tPage('retry')}</Button>
            </div>
          )}
          {!people && !loadError && <Skeleton className="h-16 w-full" />}
          {people?.length === 0 && <p role="alert" className="text-sm text-destructive">{t('responsiblesEmpty')}</p>}
          {people && people.length > 0 && request.items.map((item, index) => {
            const fieldId = `lab-assign-${item.id}`;
            const invalid = showErrors && !chosen[item.id];
            return (
              <div key={item.id} className="space-y-1.5">
                <div className="text-sm">
                  <p className="font-medium">{index + 1}. {item.product_name}{item.quantity > 1 && <span className="font-normal text-muted-foreground"> ×{item.quantity}</span>}</p>
                  <p className="text-xs text-muted-foreground">
                    {[item.specifications_text, item.due_date && t('due', { date: formatDisplayDate(item.due_date) })].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <Label htmlFor={fieldId}>{t('responsible')}</Label>
                <Select
                  value={chosen[item.id] ?? ''}
                  onValueChange={(v) => { if (v) setChosen((prev) => ({ ...prev, [item.id]: v })); }}
                  disabled={busy}
                >
                  <SelectTrigger id={fieldId} data-help-id="lab-requests.field.responsible" aria-invalid={invalid || undefined}>
                    <SelectValue placeholder={t('responsiblePick')} />
                  </SelectTrigger>
                  <SelectContent>{people.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
                {invalid && <p role="alert" className="text-sm text-destructive">{t('responsibleRequired')}</p>}
              </div>
            );
          })}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>{t('back')}</Button>
          <Button data-help-id="lab-requests.btn.assign-confirm" onClick={submit} loading={busy} disabled={busy || !people?.length}>{t('assignConfirm')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
