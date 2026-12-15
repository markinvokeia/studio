'use client';

import * as React from 'react';
import { CalendarClock, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';

import { cn, formatDateTime } from '@/lib/utils';

import type { LabCustomerSegment, LabRequestMissing, LabRequestStatus } from '@/lib/types';

const STATUS_VARIANT: Record<LabRequestStatus, 'outline' | 'info' | 'warning' | 'success' | 'default' | 'destructive'> = {
  // Todavía no llegó: es un aviso para prever el trabajo.
  pipeline: 'outline',
  received: 'info',
  clarification: 'warning',
  validated: 'success',
  // Ya no la tiene Ventas: sigue en producción.
  assigned: 'default',
  cancelled: 'destructive',
};

export function LabRequestStatusBadge({ status }: { status: LabRequestStatus }) {
  const t = useTranslations('LabRequestsPage.status');
  return <Badge variant={STATUS_VARIANT[status] ?? 'outline'} className="whitespace-nowrap">{t(status)}</Badge>;
}

export function LabSegmentBadge({ segment }: { segment: LabCustomerSegment | null | undefined }) {
  const t = useTranslations('LabRequestsPage.segment');
  if (!segment) return null;
  return (
    <Badge variant={segment === 'vip' || segment === 'preferred_high' ? 'default' : 'secondary'} className="whitespace-nowrap px-1.5 py-0 text-[10px]">
      {t(segment)}
    </Badge>
  );
}

/** El odontólogo; si la orden no tiene uno con ficha, el que figura en ella. */
export function LabDoctorName({ id, name }: { id: string | null; name: string | null }) {
  const t = useTranslations('LabRequestsPage');
  if (id) return <>{name}</>;
  return <span>{name || t('noDoctor')}{name && <span className="text-muted-foreground"> ({t('doctorNoRecord')})</span>}</span>;
}

/** En Pipeline, cuándo viene el paciente a la clínica; en las demás, si la clínica anuló la orden. */
export function LabStudyOrderNote({ status, scanAt, orderCancelled, className }: {
  status: LabRequestStatus; scanAt: string | null; orderCancelled: boolean; className?: string;
}) {
  const t = useTranslations('LabRequestsPage');
  if (status === 'pipeline') {
    return (
      <span className={cn('inline-flex items-center gap-1 text-xs text-muted-foreground', className)}>
        <CalendarClock className="h-3 w-3 shrink-0" aria-hidden="true" />
        {scanAt ? t('scanAt', { date: formatDateTime(scanAt) }) : t('scanUnscheduled')}
      </span>
    );
  }
  if (!orderCancelled || status === 'cancelled') return null;
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs font-medium text-destructive', className)}>
      <TriangleAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
      {t('studyOrderCancelled')}
    </span>
  );
}

/** Texto de algo que falta para validar. Con `withProduct` nombra el trabajo. */
export function useLabMissingText() {
  const t = useTranslations('LabRequestsPage.missing');
  const tKind = useTranslations('LabRequestsPage.fileKind');
  return React.useCallback((missing: LabRequestMissing, withProduct = true) => {
    const text = missing.code === 'specification'
      ? t(missing.problem && missing.problem !== 'missing' ? 'specificationInvalid' : 'specification', { label: missing.label ?? '' })
      : missing.code === 'file' ? t('file', { kind: missing.kind ? tKind(missing.kind) : '' })
        : t(missing.code);
    return withProduct && missing.product ? `${missing.product}: ${text}` : text;
  }, [t, tKind]);
}
