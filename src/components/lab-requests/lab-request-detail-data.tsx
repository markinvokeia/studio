'use client';

import * as React from 'react';
import { Mail, Phone } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { WhatsAppIcon } from '@/components/icons/whatsapp-icon';
import { LabField, LabFields, LabNote } from './lab-detail-fields';

import { usePermissions } from '@/hooks/usePermissions';
import { formatPhoneNumber } from '@/lib/phone-text';
import { formatDisplayDate, formatUtcDateTime } from '@/lib/utils';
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

/** Datos del pedido: lo primero del detalle, siempre a la vista. */
export function LabRequestData({ detail }: { detail: LabRequestDetail }) {
  const t = useTranslations('LabRequestsPage.detail');
  const tPage = useTranslations('LabRequestsPage');
  const { hasPermission } = usePermissions();
  const openStudyOrder = useStudyOrderSheet((s) => s.open);

  const sede = detail.received_at_lab ? tPage('laboratory') : detail.sede_name;
  const channel = detail.channel ? tPage(`channel.${detail.channel}`) : null;
  const phone = contactPhone(detail.doctor.phone);
  const studyOrder = detail.study_order_id && detail.study_order_number
    ? { id: detail.study_order_id, order_number: detail.study_order_number } : null;

  return (
    <section data-help-id="lab-requests.section.detail-data" className="space-y-3 rounded-xl border bg-card p-3">
      <h3 className="text-sm font-semibold">{t('orderData')}</h3>
      <LabFields>
        <LabField label={t('sede')}>{sede || '—'}</LabField>
        <LabField label={t('channel')}>{channel || '—'}</LabField>
        {detail.study_order_number && (
          <LabField label={t('studyOrder')}>
            {studyOrder && hasPermission(STUDY_ORDERS_PERMISSIONS.VIEW_DETAIL) ? (
              <button type="button" data-help-id="lab-requests.btn.study-order" onClick={() => openStudyOrder(studyOrder)} className="rounded text-left text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {studyOrder.order_number}
              </button>
            ) : detail.study_order_number}
          </LabField>
        )}
        {detail.agreement && <LabField label={t('agreement')}>{detail.agreement.name}</LabField>}
        <LabField label={t(detail.status === 'pipeline' ? 'createdAt' : 'received')}>{formatUtcDateTime(detail.received_at)}</LabField>
        <LabField label={t('requiredDate')}>{detail.required_date ? formatDisplayDate(detail.required_date) : t('standard')}</LabField>
        {(phone || detail.doctor.email) && (
          <LabField label={t('doctorContact')}>
            {phone && <a href={`tel:+${phone.digits}`} className="block hover:underline">{phone.text}</a>}
            {detail.doctor.email && <a href={`mailto:${detail.doctor.email}`} className="block break-all hover:underline">{detail.doctor.email}</a>}
          </LabField>
        )}
      </LabFields>
      {detail.internal_notes && <LabNote label={t('notes')} text={detail.internal_notes} />}
    </section>
  );
}
