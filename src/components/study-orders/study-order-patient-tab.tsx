'use client';

import * as React from 'react';
import { Check, Copy, Mail, MessageCircle, Phone, UserRound, UserRoundX } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import { Can } from '@/components/auth/Can';

import { formatPhoneNumber } from '@/lib/phone-text';
import { formatDisplayDate } from '@/lib/utils';
import { usePatientView } from '@/stores/patient-view-store';

import { PATIENTS_PERMISSIONS } from '@/constants/permissions';
import type { StudyOrder } from '@/lib/types';

/**
 * Pestaña Paciente del detalle de la orden: a quién se atiende, no cuánto debe (para eso está el
 * estado de cuenta, con su propio permiso).
 *
 * Cabecera con nombre, documento, nº interno y edad, y el atajo a la ficha completa. Debajo, los
 * datos agrupados: contacto (con llamar, WhatsApp y copiar), datos personales y cobertura.
 *
 * Cuando la orden todavía no está vinculada a una ficha —el derivador la cargó a mano— se muestran
 * igual los datos sueltos que trae la orden, avisando que son eso: son los únicos que hay.
 */
export function StudyOrderPatientTab({ order, readOnly = false }: { order: StudyOrder; readOnly?: boolean }) {
    const t = useTranslations('StudyOrdersPage');
    const { open: openPatientView } = usePatientView();
    const p = order.patient;

    if (!p) {
        return (
            <div className="space-y-4">
                <div className="flex items-start gap-2.5 rounded-lg border border-dashed border-amber-300 bg-amber-50/60 p-3 dark:border-amber-900/50 dark:bg-amber-950/20">
                    <UserRoundX className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                    <p className="text-sm">{t('patientTab.notLinked')}</p>
                </div>
                <PatientHeader name={order.patient_name} subtitle={order.patient_document} />
                <Section title={t('patientTab.contact')}>
                    <ContactRow kind="phone" label={t('form.patientPhone')} value={order.patient_phone} />
                    <ContactRow kind="email" label={t('form.patientEmail')} value={order.patient_email} />
                </Section>
            </div>
        );
    }

    const age = ageOf(p.birthday);
    const sexLabel = p.sex === 'male' ? t('patientTab.sexMale')
        : p.sex === 'female' ? t('patientTab.sexFemale')
            : p.sex && p.sex !== 'none' ? p.sex : null;

    return (
        <div className="space-y-5">
            <PatientHeader
                name={p.name}
                subtitle={[
                    p.identity_document && t('patientTab.document', { value: p.identity_document }),
                    p.internal_id && t('patientTab.internalId', { value: p.internal_id }),
                ].filter(Boolean).join(' · ')}
                badges={(
                    <>
                        {age != null && <Badge variant="secondary" className="font-normal">{t('patientTab.years', { age })}</Badge>}
                        {p.is_active === false && <Badge variant="destructive">{t('patientTab.inactive')}</Badge>}
                    </>
                )}
                action={!readOnly ? (
                    <Can permission={PATIENTS_PERMISSIONS.VIEW_DETAIL}>
                        <Button
                            variant="outline"
                            size="sm"
                            className="h-8 shrink-0 gap-1.5"
                            data-help-id="study-orders.btn.open-patient"
                            onClick={() => openPatientView({
                                userId: p.id,
                                userName: p.name,
                                userEmail: p.email ?? undefined,
                                userPhone: p.phone_number ?? undefined,
                            })}
                        >
                            <UserRound className="h-4 w-4" aria-hidden="true" />
                            {t('patientTab.openRecord')}
                        </Button>
                    </Can>
                ) : null}
            />

            <Section title={t('patientTab.contact')}>
                <ContactRow kind="phone" label={t('form.patientPhone')} value={p.phone_number} whatsapp />
                <ContactRow kind="phone" label={t('patientTab.alternativePhone')} value={p.alternative_phone} />
                <ContactRow kind="email" label={t('form.patientEmail')} value={p.email} />
            </Section>

            <Section title={t('patientTab.personal')}>
                <Field
                    label={t('patientTab.birthday')}
                    value={p.birthday ? formatDisplayDate(p.birthday) : null}
                />
                <Field label={t('patientTab.sex')} value={sexLabel} />
                <Field label={t('patientTab.address')} value={p.address} wide />
            </Section>

            <Section title={t('patientTab.coverage')}>
                <Field label={t('patientTab.mutualSociety')} value={p.mutual_society_name} />
                <Field label={t('patientTab.assignedDoctor')} value={p.assigned_doctor_name} />
            </Section>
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

function initialsOf(name: string): string {
    return name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

function PatientHeader({ name, subtitle, badges, action }: {
    name: string;
    subtitle?: string | null;
    badges?: React.ReactNode;
    action?: React.ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/20 p-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary/10 text-base font-semibold text-primary">
                {initialsOf(name) || '?'}
            </span>
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-base font-semibold">{name}</p>
                    {badges}
                </div>
                {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
            </div>
            {action}
        </div>
    );
}

/** Un grupo de datos; si ninguno tiene valor, no se muestra. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
    const hasContent = React.Children.toArray(children).some((child) =>
        React.isValidElement<{ value?: unknown }>(child) && !!child.props.value);
    if (!hasContent) return null;
    return (
        <section className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h4>
            <dl className="grid grid-cols-1 gap-x-4 gap-y-3 rounded-lg border p-3 sm:grid-cols-2">{children}</dl>
        </section>
    );
}

function Field({ label, value, wide = false }: { label: string; value?: string | null; wide?: boolean }) {
    if (!value) return null;
    return (
        <div className={wide ? 'space-y-0.5 sm:col-span-2' : 'space-y-0.5'}>
            <dt className="text-[11px] text-muted-foreground">{label}</dt>
            <dd className="break-words text-sm">{value}</dd>
        </div>
    );
}

/** Teléfono o correo con sus atajos: llamar / escribir, WhatsApp (sólo el celular) y copiar. */
function ContactRow({ kind, label, value, whatsapp = false }: {
    kind: 'phone' | 'email';
    label: string;
    value?: string | null;
    whatsapp?: boolean;
}) {
    const t = useTranslations('StudyOrdersPage.patientTab');
    const [copied, setCopied] = React.useState(false);
    if (!value) return null;

    const digits = value.replace(/[^\d]/g, '');
    const shown = kind === 'phone' ? formatPhoneNumber(value) || value : value;
    const href = kind === 'phone' ? `tel:${value.replace(/[^\d+]/g, '')}` : `mailto:${value}`;
    const copy = () => {
        void navigator.clipboard?.writeText(value).then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
        }).catch(() => { /* sin portapapeles: no se copia */ });
    };

    return (
        <div className="space-y-0.5">
            <dt className="text-[11px] text-muted-foreground">{label}</dt>
            <dd className="flex min-w-0 items-center gap-1">
                <a href={href} className="truncate text-sm hover:underline">{shown}</a>
                <span className="ml-auto flex shrink-0 items-center">
                    <Button asChild variant="ghost" size="icon" className="h-7 w-7" title={kind === 'phone' ? t('call') : t('sendEmail')}>
                        <a href={href} aria-label={kind === 'phone' ? t('call') : t('sendEmail')}>
                            {kind === 'phone'
                                ? <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                                : <Mail className="h-3.5 w-3.5" aria-hidden="true" />}
                        </a>
                    </Button>
                    {whatsapp && digits.length >= 8 && (
                        <Button asChild variant="ghost" size="icon" className="h-7 w-7" title={t('whatsapp')}>
                            <a href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer" aria-label={t('whatsapp')}>
                                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                        </Button>
                    )}
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={copy} title={t('copy')} aria-label={t('copy')}>
                        {copied
                            ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                            : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                    </Button>
                </span>
            </dd>
        </div>
    );
}

export default StudyOrderPatientTab;
