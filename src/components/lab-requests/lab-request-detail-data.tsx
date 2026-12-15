'use client';

import * as React from 'react';
import { ChevronDown, Mail, Phone } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { WhatsAppIcon } from '@/components/icons/whatsapp-icon';

import { usePermissions } from '@/hooks/usePermissions';
import { formatPhoneNumber } from '@/lib/phone-text';
import { cn, formatDisplayDate, formatUtcDateTime } from '@/lib/utils';
import { useStudyOrderSheet } from '@/stores/study-order-sheet-store';

import { STUDY_ORDERS_PERMISSIONS } from '@/constants/permissions';
import type { LabRequestDetail } from '@/lib/types';

/** Teléfono para mostrar y marcar, con código de país; null si lo guardado no es un número. */
function contactPhone(phone: string | null | undefined): { text: string; digits: string } | null {
  const text = formatPhoneNumber(phone);
  const digits = text.replace(/\D/g, '');
  return digits.length >= 8 && !/[a-z]/i.test(text) ? { text, digits } : null;
}

/** Escribirle o llamar al odontólogo, para resolver una aclaración. */
export function LabDoctorContact({ phone, email }: { phone: string | null; email: string | null }) {
  const t = useTranslations('LabRequestsPage.detail');
  const tPage = useTranslations('LabRequestsPage');
  const number = contactPhone(phone);
  if (!number && !email) return null;
  return (
    <div data-help-id="lab-requests.section.contact" className="flex flex-wrap gap-1.5">
      {number && (
        <>
          <Button asChild size="sm" variant="outline" className="h-8 gap-1.5 bg-card">
            <a href={`https://wa.me/${number.digits}`} target="_blank" rel="noopener noreferrer"><WhatsAppIcon className="h-4 w-4" aria-hidden="true" />{tPage('channel.whatsapp')}</a>
          </Button>
          <Button asChild size="sm" variant="outline" className="h-8 gap-1.5 bg-card">
            <a href={`tel:+${number.digits}`}><Phone className="h-3.5 w-3.5" aria-hidden="true" />{t('call')}</a>
          </Button>
        </>
      )}
      {email && (
        <Button asChild size="sm" variant="outline" className="h-8 gap-1.5 bg-card">
          <a href={`mailto:${email}`}><Mail className="h-3.5 w-3.5" aria-hidden="true" />{tPage('channel.email')}</a>
        </Button>
      )}
    </div>
  );
}

/** Datos del pedido: en un panel ancho, una columna; en uno angosto, un bloque plegado. */
export function LabRequestData({ detail, className }: { detail: LabRequestDetail; className?: string }) {
  const t = useTranslations('LabRequestsPage.detail');
  const tPage = useTranslations('LabRequestsPage');
  const { hasPermission } = usePermissions();
  const openStudyOrder = useStudyOrderSheet((s) => s.open);
  const [open, setOpen] = React.useState(false);
  const contentId = React.useId();

  const sede = detail.received_at_lab ? tPage('laboratory') : detail.sede_name;
  const channel = detail.channel ? tPage(`channel.${detail.channel}`) : null;
  const phone = contactPhone(detail.doctor.phone);
  const studyOrder = detail.study_order_id && detail.study_order_number
    ? { id: detail.study_order_id, order_number: detail.study_order_number } : null;

  return (
    <section data-help-id="lab-requests.section.detail-data" className={cn('rounded-xl border bg-card', className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 rounded-xl p-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [@container_(min-width:56rem)]:hidden"
      >
        <span className="shrink-0 font-semibold">{t('orderData')}</span>
        <span className="min-w-0 flex-1 truncate text-muted-foreground">{!open && [sede, channel, studyOrder?.order_number].filter(Boolean).join(' · ')}</span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>
      <h3 className="hidden p-3 pb-0 text-sm font-semibold [@container_(min-width:56rem)]:block">{t('orderData')}</h3>
      <div id={contentId} className={cn('space-y-3 p-3 [@container_(min-width:56rem)]:block', open ? 'pt-0 [@container_(min-width:56rem)]:pt-3' : 'hidden')}>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm [@container_(min-width:40rem)]:grid-cols-3 [@container_(min-width:56rem)]:grid-cols-1">
          <Row label={t('sede')}>{sede || '—'}</Row>
          <Row label={t('channel')}>{channel || '—'}</Row>
          {detail.study_order_number && (
            <Row label={t('studyOrder')}>
              {studyOrder && hasPermission(STUDY_ORDERS_PERMISSIONS.VIEW_DETAIL) ? (
                <button type="button" data-help-id="lab-requests.btn.study-order" onClick={() => openStudyOrder(studyOrder)} className="rounded text-left text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {studyOrder.order_number}
                </button>
              ) : detail.study_order_number}
            </Row>
          )}
          {detail.agreement && <Row label={t('agreement')}>{detail.agreement.name}</Row>}
          <Row label={t(detail.status === 'pipeline' ? 'createdAt' : 'received')}>{formatUtcDateTime(detail.received_at)}</Row>
          <Row label={t('requiredDate')}>{detail.required_date ? formatDisplayDate(detail.required_date) : t('standard')}</Row>
          {(phone || detail.doctor.email) && (
            <Row label={t('doctorContact')}>
              {phone && <a href={`tel:+${phone.digits}`} className="block hover:underline">{phone.text}</a>}
              {detail.doctor.email && <a href={`mailto:${detail.doctor.email}`} className="block break-all hover:underline">{detail.doctor.email}</a>}
            </Row>
          )}
        </dl>
        {detail.internal_notes && (
          <div className="rounded-lg bg-muted/40 px-3 py-2 text-sm">
            <p className="text-xs text-muted-foreground">{t('notes')}</p>
            <p className="whitespace-pre-wrap break-words">{detail.internal_notes}</p>
          </div>
        )}
      </div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}
