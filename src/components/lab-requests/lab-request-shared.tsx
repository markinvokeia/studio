'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';

import type { LabCustomerSegment, LabRequestMissing, LabRequestStatus } from '@/lib/types';

const STATUS_VARIANT: Record<LabRequestStatus, 'info' | 'warning' | 'success' | 'default' | 'outline'> = {
  received: 'info',
  clarification: 'warning',
  validated: 'success',
  // Ya no la tiene Ventas: sigue en producción.
  assigned: 'default',
  cancelled: 'outline',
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

export function LabMissingList({ missing }: { missing: LabRequestMissing[] }) {
  const text = useLabMissingText();
  return (
    <ul className="list-disc space-y-0.5 pl-4 text-sm">
      {missing.map((m, i) => <li key={`${m.code}-${m.item_id ?? ''}-${i}`}>{text(m)}</li>)}
    </ul>
  );
}
