'use client';

import * as React from 'react';
import Link from 'next/link';
import { FlaskConical, RefreshCw } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { LabRequestFormSheet } from '@/components/lab-requests/lab-request-form-sheet';
import { LabRequestStatusBadge } from '@/components/lab-requests/lab-request-shared';

import { usePermissions } from '@/hooks/usePermissions';
import { fetchLabReferral } from '@/services/lab-requests';

import { LAB_REQUESTS_PERMISSIONS, STUDY_ORDERS_PERMISSIONS } from '@/constants/permissions';
import type { LabStudyOrderReferral } from '@/lib/types';

/**
 * Derivación de la orden al laboratorio: la solicitud que ya tiene o, si incluye trabajos de
 * laboratorio, el botón para crearla. Sin nada que mostrar no ocupa lugar.
 */
export function StudyOrderLabReferral({ orderId, refreshKey, readOnly }: { orderId: string; refreshKey: number; readOnly?: boolean }) {
  const t = useTranslations('StudyOrdersPage.labReferral');
  const locale = useLocale();
  const { hasPermission } = usePermissions();
  const canView = hasPermission(STUDY_ORDERS_PERMISSIONS.VIEW_ALL);
  const canCreate = hasPermission(LAB_REQUESTS_PERMISSIONS.CREATE) && !readOnly;
  const canOpen = hasPermission(LAB_REQUESTS_PERMISSIONS.VIEW_MENU);

  const [loaded, setLoaded] = React.useState<{ orderId: string; referral: LabStudyOrderReferral } | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [reloadKey, setReloadKey] = React.useState(0);
  /** Lo que se está derivando: no cambia si el detalle se recarga con el formulario abierto. */
  const [deriving, setDeriving] = React.useState<LabStudyOrderReferral | null>(null);

  React.useEffect(() => {
    if (!canView) return;
    const controller = new AbortController();
    setFailed(false);
    fetchLabReferral(orderId, { signal: controller.signal })
      .then((referral) => { if (!controller.signal.aborted) setLoaded({ orderId, referral }); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [orderId, refreshKey, reloadKey, canView]);

  // Cambiar de orden cierra el formulario de la anterior.
  React.useEffect(() => { setDeriving(null); }, [orderId]);

  const reload = () => setReloadKey((k) => k + 1);
  const referral = loaded?.orderId === orderId ? loaded.referral : null;

  let content: React.ReactNode = null;
  if (failed) {
    // A quien no puede derivar no le sirve saberlo.
    content = canCreate ? (
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>{t('loadError')}</span>
        <Button size="sm" variant="ghost" className="h-8 gap-1.5" onClick={reload}><RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />{t('retry')}</Button>
      </div>
    ) : null;
  } else if (referral?.request) {
    content = (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
          <FlaskConical className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          {t('referred')}
          <span className="font-mono tabular-nums">{referral.request.request_number}</span>
          <LabRequestStatusBadge status={referral.request.status} />
        </div>
        {canOpen && (
          <Button asChild size="sm" variant="outline" className="h-8" data-help-id="study-orders.btn.open-lab-request">
            <Link href={`/${locale}/lab-requests?request=${encodeURIComponent(referral.request.id)}`}>{t('open')}</Link>
          </Button>
        )}
      </div>
    );
  } else if (referral?.can_refer && canCreate) {
    content = (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2 text-sm">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <div className="min-w-0">
            <p>{t('title')}</p>
            <p className="text-xs text-muted-foreground">
              {Array.from(new Set(referral.items.map((i) => i.product_name))).join(' · ')}
            </p>
          </div>
        </div>
        <Button size="sm" className="h-8" data-help-id="study-orders.btn.refer-lab" onClick={() => setDeriving(referral)}>{t('action')}</Button>
      </div>
    );
  }

  return (
    <>
      {content && <section data-help-id="study-orders.section.lab-referral" className="rounded-lg border border-border p-3">{content}</section>}
      <LabRequestFormSheet
        open={!!deriving}
        onOpenChange={(open) => { if (!open) setDeriving(null); }}
        request={null}
        referral={deriving}
        onSaved={reload}
      />
    </>
  );
}
