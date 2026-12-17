'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { LabSegmentBadge } from './lab-request-shared';

import { useAsyncAction } from '@/hooks/use-async-action';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/use-toast';
import { REQUEST_TIMEOUT_MS } from '@/services/api';
import { fetchLabDoctorSegment, saveLabDoctorSegment } from '@/services/lab-requests';

import { BUSINESS_CONFIG_PERMISSIONS } from '@/constants/permissions';
import type { LabCustomerSegment } from '@/lib/types';

const SEGMENTS: LabCustomerSegment[] = ['vip', 'preferred_high', 'preferred', 'active', 'occasional'];
const NONE = '__none__';

/**
 * Segmento comercial del odontólogo. Se guarda al elegirlo, aparte del formulario que lo contenga.
 * Está también en la solicitud porque los odontólogos derivantes no tienen ficha en Doctores.
 */
export function LabDoctorSegment({ doctorId, disabled }: { doctorId: string; disabled?: boolean }) {
  const t = useTranslations('LabRequestsPage.segment');
  const { toast } = useToast();
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission(BUSINESS_CONFIG_PERMISSIONS.DOCTORS_UPDATE);

  /** Con el id del odontólogo: una respuesta vieja no se muestra en otro. */
  const [loaded, setLoaded] = React.useState<{ doctorId: string; segment: LabCustomerSegment | null } | null>(null);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    fetchLabDoctorSegment(doctorId, { signal: controller.signal })
      .then((segment) => { if (!controller.signal.aborted) setLoaded({ doctorId, segment }); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [doctorId]);

  const save = useAsyncAction(
    async (id: string, segment: LabCustomerSegment | null) => ({
      doctorId: id,
      segment: await saveLabDoctorSegment(id, segment, { timeoutMs: REQUEST_TIMEOUT_MS.mutation }),
    }),
    {
      onSuccess: (result) => {
        setLoaded((prev) => (prev?.doctorId === result.doctorId ? result : prev));
        toast({ title: t('saved') });
      },
    },
  );

  if (failed) return <p className="text-xs text-muted-foreground">{t('loadError')}</p>;
  if (loaded?.doctorId !== doctorId) return null;
  const { segment } = loaded;

  if (!canEdit) {
    if (!segment) return null;
    return <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{t('label')} <LabSegmentBadge segment={segment} /></div>;
  }
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted-foreground">{t('label')}</span>
      <Select
        value={segment ?? NONE}
        onValueChange={(v) => { if (v) void save.run(doctorId, v === NONE ? null : (v as LabCustomerSegment)); }}
        disabled={disabled || save.isPending}
      >
        <SelectTrigger data-help-id="lab-requests.field.segment" className="h-7 w-auto gap-1.5 text-xs" aria-label={t('label')}><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>{t('none')}</SelectItem>
          {SEGMENTS.map((s) => <SelectItem key={s} value={s}>{t(s)}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
