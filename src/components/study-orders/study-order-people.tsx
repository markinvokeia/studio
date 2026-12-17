'use client';

import * as React from 'react';
import { Check, Copy, MessageCircle, Stethoscope, User, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import { usePermissions } from '@/hooks/usePermissions';
import { formatPhoneNumber } from '@/lib/phone-text';
import { usePatientView } from '@/stores/patient-view-store';

import { PATIENTS_PERMISSIONS } from '@/constants/permissions';
import type { StudyOrder } from '@/lib/types';

/**
 * Paciente y odontólogo de la orden, lado a lado si el panel da el ancho.
 *
 * De cada uno se dice si está vinculado a una ficha o si es solo lo que se escribió en la orden:
 * no es lo mismo el odontólogo con cuenta que el nombre que traía el papel. Del paciente vinculado
 * se llega a la ficha, donde está el resto de sus datos.
 */

type LinkState = 'linked' | 'onOrder' | 'missing';

const BADGE_BY_STATE: Record<LinkState, 'success' | 'warning' | 'outline'> = {
    linked: 'success',
    onOrder: 'warning',
    missing: 'outline',
};

interface PersonRow {
    label: string;
    value: string | null | undefined;
    /** Con atajos para llamar, escribir o copiar. */
    kind?: 'mobile' | 'phone' | 'email';
}

export interface StudyOrderPeopleProps {
    order: StudyOrder;
    /** Ofrece abrir la ficha del paciente (además hace falta el permiso). */
    canOpenRecord?: boolean;
}

export function StudyOrderPeople({ order, canOpenRecord = false }: StudyOrderPeopleProps) {
    const t = useTranslations('StudyOrdersPage');
    const { hasPermission } = usePermissions();
    const openPatientView = usePatientView((state) => state.open);
    const { patient, doctor } = order;

    const age = ageOf(patient?.birthday);
    const doctorName = doctor?.name ?? order.doctor_name ?? order.referring_doctor_name;
    const doctorState: LinkState = order.doctor_id ? 'linked' : order.referring_doctor_name ? 'onOrder' : 'missing';

    return (
        <div className="grid grid-cols-1 gap-3 [@container(min-width:560px)]:grid-cols-2">
            <PersonCard
                icon={User}
                title={t('people.patient')}
                name={patient?.name ?? order.patient_name}
                state={order.patient_id ? 'linked' : 'onOrder'}
                badges={(
                    <>
                        {age !== null && <span className="text-sm text-muted-foreground">{t('patientTab.years', { age })}</span>}
                        {patient?.is_active === false && <Badge variant="destructive">{t('patientTab.inactive')}</Badge>}
                    </>
                )}
                action={patient && canOpenRecord && hasPermission(PATIENTS_PERMISSIONS.VIEW_DETAIL) ? (
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1.5 px-2.5 text-xs"
                        data-help-id="study-orders.btn.open-patient"
                        onClick={() => openPatientView({
                            userId: patient.id,
                            userName: patient.name,
                            userEmail: patient.email ?? undefined,
                            userPhone: patient.phone_number ?? undefined,
                        })}
                    >
                        <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('patientTab.openRecord')}
                    </Button>
                ) : null}
                rows={[
                    { label: t('form.patientDocument'), value: patient?.identity_document ?? order.patient_document },
                    { label: t('patientTab.internalId'), value: patient?.internal_id },
                    { label: t('form.patientPhone'), value: patient?.phone_number ?? order.patient_phone, kind: 'mobile' },
                    { label: t('patientTab.alternativePhone'), value: patient?.alternative_phone, kind: 'phone' },
                    { label: t('form.patientEmail'), value: patient?.email ?? order.patient_email, kind: 'email' },
                    { label: t('patientTab.mutualSociety'), value: patient?.mutual_society_name },
                ]}
            />
            <PersonCard
                icon={Stethoscope}
                title={t('people.doctor')}
                name={doctorName}
                state={doctorState}
                rows={[
                    { label: t('form.patientDocument'), value: doctor?.identity_document },
                    { label: t('people.rut'), value: doctor?.rut },
                    { label: t('form.patientPhone'), value: doctor?.phone_number ?? doctor?.alternative_phone, kind: 'phone' },
                    { label: t('form.patientEmail'), value: doctor?.email, kind: 'email' },
                    { label: t('people.office'), value: doctor?.address },
                ]}
            />
        </div>
    );
}

/**
 * Edad a partir de la fecha de nacimiento. La fecha se corta antes de parsear: `new Date` sobre un
 * ISO con zona puede correr el día y cambiar la edad justo en el cumpleaños.
 */
function ageOf(birthday: string | null | undefined): number | null {
    if (!birthday) return null;
    const born = new Date(`${birthday.replace('Z', '').split('T')[0]}T00:00:00`);
    if (Number.isNaN(born.getTime())) return null;
    const now = new Date();
    let age = now.getFullYear() - born.getFullYear();
    const beforeBirthday = now.getMonth() < born.getMonth()
        || (now.getMonth() === born.getMonth() && now.getDate() < born.getDate());
    if (beforeBirthday) age -= 1;
    return age >= 0 && age < 130 ? age : null;
}

function PersonCard({ icon: Icon, title, name, state, badges, action, rows }: {
    icon: React.ElementType;
    title: string;
    name?: string | null;
    state: LinkState;
    badges?: React.ReactNode;
    /** Botón de la esquina: si está, sobra decir que la ficha está vinculada. */
    action?: React.ReactNode;
    rows: PersonRow[];
}) {
    const t = useTranslations('StudyOrdersPage.people');
    const filled = rows.filter(({ value }) => !!value?.trim());
    return (
        <section className="min-w-0 rounded-lg border p-3">
            <div className="flex min-h-7 items-center gap-2">
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <h4 className="min-w-0 truncate text-xs uppercase tracking-wide text-muted-foreground">{title}</h4>
                <div className="ml-auto shrink-0">
                    {action ?? <Badge variant={BADGE_BY_STATE[state]}>{t(`state.${state}`)}</Badge>}
                </div>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <p className="min-w-0 break-words font-medium">{name?.trim() || '—'}</p>
                {badges}
            </div>
            {filled.length > 0 && (
                <dl className="mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5 text-sm">
                    {filled.map(({ label, value, kind }) => (
                        <React.Fragment key={label}>
                            <dt className="py-0.5 text-muted-foreground">{label}</dt>
                            <dd className="min-w-0 break-words py-0.5">
                                {kind ? <ContactValue kind={kind} value={value!} /> : value}
                            </dd>
                        </React.Fragment>
                    ))}
                </dl>
            )}
        </section>
    );
}

/** Teléfono o correo: tocarlo llama o escribe; al lado, WhatsApp (solo el celular) y copiar. */
function ContactValue({ kind, value }: { kind: NonNullable<PersonRow['kind']>; value: string }) {
    const t = useTranslations('StudyOrdersPage.patientTab');
    const [copied, setCopied] = React.useState(false);
    const isPhone = kind !== 'email';
    const digits = value.replace(/[^\d]/g, '');
    const copy = () => {
        void navigator.clipboard?.writeText(value).then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
        }).catch(() => { /* sin portapapeles: no se copia */ });
    };

    return (
        <span className="flex min-w-0 items-center gap-0.5">
            <a
                href={isPhone ? `tel:${value.replace(/[^\d+]/g, '')}` : `mailto:${value}`}
                title={isPhone ? t('call') : `${t('sendEmail')}: ${value}`}
                className="min-w-0 truncate hover:underline"
            >
                {isPhone ? formatPhoneNumber(value) || value : value}
            </a>
            {kind === 'mobile' && digits.length >= 8 && (
                <Button asChild variant="ghost" size="icon" className="h-6 w-6 shrink-0" title={t('whatsapp')}>
                    <a href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer" aria-label={t('whatsapp')}>
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                </Button>
            )}
            <Button type="button" variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={copy} title={t('copy')} aria-label={t('copy')}>
                {copied
                    ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            </Button>
        </span>
    );
}

export default StudyOrderPeople;
