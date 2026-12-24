'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { Check, Loader2, Wand2, X } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { useAsyncAction } from '@/hooks/use-async-action';
import { dental3dApi } from '@/lib/dental3d/api';

import type { Dental3dRegistration } from '@/lib/dental3d/types';

interface AutoRegistrationProps {
  patientId: string;
  studyId: string;
  referenceId: string;
  registration: Dental3dRegistration | null;
  onRegistration: (registration: Dental3dRegistration) => void;
  /** Si no se puede correr todavía, el motivo (se muestra en lugar de lanzar un trabajo que fallaría). */
  disabledReason?: string | null;
  helpId?: string;
}

/** Registro automático de un STL contra la segmentación del CBCT: propuesta, error por diente y revisión. */
export function AutoRegistration({
  patientId, studyId, referenceId, registration, onRegistration, disabledReason, helpId,
}: AutoRegistrationProps) {
  const t = useTranslations('Dental3d.viewer.auto');
  const [running, setRunning] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  // Mientras el trabajo está en cola o en curso, se consulta cada 2 s.
  React.useEffect(() => {
    if (!running) return;
    let alive = true;
    const id = setInterval(async () => {
      try {
        const job = await dental3dApi.getJob(patientId, running);
        if (!alive || job.status === 'queued' || job.status === 'running') return;
        setRunning(null);
        if (job.status === 'failed') { setError(job.error ?? t('failed')); return; }
        const regs = await dental3dApi.listRegistrations(patientId, studyId);
        const latest = regs.find((r) => r.referenceStudyId === referenceId);
        if (latest && alive) onRegistration(latest);
      } catch (e) {
        if (alive) { setRunning(null); setError(e instanceof Error ? e.message : t('failed')); }
      }
    }, 2000);
    return () => { alive = false; clearInterval(id); };
  }, [running, patientId, studyId, referenceId, onRegistration, t]);

  const start = useAsyncAction(() => dental3dApi.createJob(patientId, studyId, 'register_auto', { referenceStudyId: referenceId }), {
    onSuccess: (job) => { setError(null); setRunning(job.id); },
    errorTitle: t('failed'),
  });
  const review = useAsyncAction((status: 'confirmed' | 'rejected') =>
    dental3dApi.reviewRegistration(patientId, studyId, registration!.id, status), {
    onSuccess: (reg) => onRegistration(reg),
    errorTitle: t('reviewFailed'),
  });

  const pending = registration?.method === 'auto' && registration.status === 'proposed';
  return (
    <div className="space-y-1.5">
      <Button variant="outline" size="sm" className="h-7 w-full text-xs" loading={start.isPending}
        disabled={!!running || review.isPending || !!disabledReason} onClick={() => start.run()} data-help-id={helpId}
        title={disabledReason ?? undefined}>
        {running ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Wand2 className="mr-1.5 h-3.5 w-3.5" />}
        {running ? t('running') : t('start')}
      </Button>
      {disabledReason && <p className="text-[11px] text-muted-foreground">{disabledReason}</p>}
      {error && <p className="text-xs text-destructive">{error}</p>}
      {registration?.perTooth && registration.perTooth.length > 0 && (
        <details className="group rounded-md border px-2 py-1.5 text-xs">
          <summary className="cursor-pointer select-none text-muted-foreground hover:text-foreground">{t('perTooth')}</summary>
        <table className="mt-1.5 w-full text-[11px]">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="font-normal">{t('tooth')}</th>
              <th className="text-right font-normal">{t('rms')}</th>
              <th className="text-right font-normal">{t('p95')}</th>
            </tr>
          </thead>
          <tbody>
            {registration.perTooth.map((r) => (
              <tr key={r.fdi} className={r.flagged ? 'text-amber-600 dark:text-amber-400' : undefined}>
                <td>{r.fdi}{r.flagged && ` · ${t(`reason.${r.reason ?? 'error'}`)}`}</td>
                <td className="text-right tabular-nums">{r.rmsMm.toFixed(2)}</td>
                <td className="text-right tabular-nums">{r.p95Mm.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </details>
      )}
      {pending && (
        <div className="flex gap-1.5">
          <Button size="sm" className="h-7 flex-1 text-xs" loading={review.isPending} onClick={() => review.run('confirmed')}>
            <Check className="mr-1 h-3.5 w-3.5" />{t('confirm')}
          </Button>
          <Button variant="outline" size="sm" className="h-7 flex-1 text-xs" disabled={review.isPending} onClick={() => review.run('rejected')}>
            <X className="mr-1 h-3.5 w-3.5" />{t('reject')}
          </Button>
        </div>
      )}
    </div>
  );
}
