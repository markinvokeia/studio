'use client';

import * as React from 'react';
import { Pencil, User } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import { cn } from '@/lib/utils';
import type { StudyOrderFormOptions } from '@/lib/types';

/**
 * El resumen de una orden en el último paso del asistente: paciente, secciones con sus estudios,
 * piezas y notas.
 *
 * La pestaña "Orden" del detalle (`StudyOrderOverview`) acomoda lo mismo en menos lugar. Los
 * estudios y las etiquetas salen de acá en las dos: revisar antes de enviar y leer después no
 * pueden decir cosas distintas.
 *
 * Recibe todo ya resuelto —códigos convertidos a etiquetas, secciones con su
 * nombre y color— porque las dos fuentes son distintas: el asistente trabaja
 * sobre la selección en curso y el detalle sobre la orden guardada. La
 * normalización la hace cada llamador con los helpers de abajo.
 */

export interface StudyOrderSummaryItem {
    id: string;
    name: string;
    /** Modificadores ya traducidos a etiquetas legibles. */
    modifiers: string[];
    notes?: string | null;
    /** Sólo el detalle los conoce: el asistente todavía no agendó nada. */
    isCancelled?: boolean;
    isScheduled?: boolean;
    isCompleted?: boolean;
}

export interface StudyOrderSummarySection {
    code: string;
    name: string;
    color?: string | null;
    items: StudyOrderSummaryItem[];
    teeth: string[];
}

export interface StudyOrderSummaryProps {
    patientName?: string | null;
    patientDocument?: string | null;
    patientPhone?: string | null;
    patientEmail?: string | null;
    /** Formas de entrega, ya traducidas. */
    deliveryLabels: string[];
    sections: StudyOrderSummarySection[];
    /** Campos libres del formulario, ya con su etiqueta. */
    texts?: Array<{ label: string; value: string }>;
    clinicalNotes?: string | null;
    /** Datos extra debajo del paciente (sede, canal, doctor, imágenes). */
    header?: React.ReactNode;
    /** Texto sin estudios. Por defecto pide elegir uno; un borrador de la clínica todavía no los necesita. */
    emptyLabel?: string;
    /** Ir a editar una parte: el código de la sección, o null para los datos de la orden. */
    onEdit?: (sectionCode: string | null) => void;
}

export function StudyOrderSummary({
    patientName, patientDocument, patientPhone, patientEmail,
    deliveryLabels, sections, texts = [], clinicalNotes, header, emptyLabel, onEdit,
}: StudyOrderSummaryProps) {
    const t = useTranslations('StudyOrdersPage');

    const contact = [patientDocument, patientPhone, patientEmail].filter(Boolean);
    const withContent = sections.filter((s) => s.items.length > 0 || s.teeth.length > 0);
    const totalItems = withContent.reduce((n, s) => n + s.items.length, 0);
    const initial = (patientName ?? '').trim().charAt(0).toUpperCase();
    const notes = clinicalNotes?.trim();

    const editButton = (sectionCode: string | null, label: string) => onEdit && (
        <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 shrink-0 px-2 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => onEdit(sectionCode)}
            aria-label={`${t('summary.edit')}: ${label}`}
        >
            <Pencil className="h-3.5 w-3.5 sm:mr-1" aria-hidden="true" />
            <span className="hidden sm:inline">{t('summary.edit')}</span>
        </Button>
    );

    return (
        <div className="space-y-4" data-help-id="study-orders.summary">
            {/* Paciente y datos de la orden */}
            <div className="overflow-hidden rounded-xl border bg-card">
                <div className="flex items-start gap-3 p-4">
                    <span
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
                        aria-hidden="true"
                    >
                        {initial || <User className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                            {t('form.patientSection')}
                        </p>
                        <p className="truncate text-base font-semibold leading-tight">{patientName || '—'}</p>
                        {contact.length > 0 ? (
                            <p className="mt-0.5 flex flex-wrap gap-x-2 text-sm text-muted-foreground">
                                {contact.map((part, index) => (
                                    <span key={part} className="min-w-0 break-all">
                                        {index > 0 && <span className="mr-2 text-muted-foreground/50" aria-hidden="true">·</span>}
                                        {part}
                                    </span>
                                ))}
                            </p>
                        ) : (
                            <p className="mt-0.5 text-sm text-muted-foreground">—</p>
                        )}
                    </div>
                    {editButton(null, t('form.patientSection'))}
                </div>

                {(header || deliveryLabels.length > 0) && (
                    <div className="space-y-3 border-t bg-muted/30 px-4 py-3">
                        {header}
                        {deliveryLabels.length > 0 && (
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                                <span className="text-xs text-muted-foreground">{t('form.deliverySection')}</span>
                                <StudyOrderDeliveryBadges labels={deliveryLabels} />
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Estudios por sección */}
            <div className="overflow-hidden rounded-xl border bg-card">
                <div className="flex items-center gap-2 border-b px-4 py-2.5">
                    <p className="text-sm font-semibold">{t('summary.studies')}</p>
                    {totalItems > 0 && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium tabular-nums text-primary">
                            {totalItems}
                        </span>
                    )}
                </div>
                {withContent.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                        {emptyLabel ?? t('form.noServicesSelected')}
                    </p>
                ) : (
                    <ul className="divide-y">
                        {withContent.map((section) => (
                            <li
                                key={section.code}
                                className="relative py-3 pl-5 pr-3 sm:pr-4"
                            >
                                <span
                                    className="absolute inset-y-3 left-0 w-1 rounded-r-full"
                                    style={{ backgroundColor: section.color || 'hsl(var(--muted-foreground) / 0.4)' }}
                                    aria-hidden="true"
                                />
                                <div className="flex items-center gap-2">
                                    <p className="min-w-0 flex-1 truncate text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                        {section.name}
                                    </p>
                                    {editButton(section.code, section.name)}
                                </div>

                                <StudyOrderItemList items={section.items} className="mt-1" />

                                {section.teeth.length > 0 && (
                                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                        <span className="text-xs text-muted-foreground">{t('summary.teeth')}</span>
                                        {section.teeth.map((tooth) => (
                                            <span
                                                key={tooth}
                                                className="rounded border bg-muted/40 px-1.5 py-px font-mono text-xs tabular-nums"
                                            >
                                                {tooth}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {(texts.length > 0 || notes) && (
                <div className="rounded-xl border bg-card p-4">
                    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                        {texts.map((entry) => (
                            <div key={entry.label} className="min-w-0">
                                <dt className="text-xs text-muted-foreground">{entry.label}</dt>
                                <dd className="mt-0.5 break-words text-sm">{entry.value}</dd>
                            </div>
                        ))}
                        {notes && (
                            <div className="min-w-0 sm:col-span-2">
                                <dt className="text-xs text-muted-foreground">{t('form.clinicalNotes')}</dt>
                                <dd className="mt-0.5 whitespace-pre-wrap text-sm">{notes}</dd>
                            </div>
                        )}
                    </dl>
                </div>
            )}
        </div>
    );
}

/** Los estudios de una sección, con sus opciones, su indicación y en qué están. */
export function StudyOrderItemList({ items, className }: { items: StudyOrderSummaryItem[]; className?: string }) {
    const t = useTranslations('StudyOrdersPage');
    if (items.length === 0) return null;
    return (
        <ul className={cn('space-y-1.5', className)}>
            {items.map((item) => (
                <li key={item.id} className="text-sm">
                    <span className={item.isCancelled ? 'line-through opacity-60' : undefined}>
                        {item.name}
                    </span>
                    {item.modifiers.map((modifier) => (
                        <Badge key={modifier} variant="outline" className="ml-1.5 px-1.5 py-0 align-middle text-[11px] font-normal">
                            {modifier}
                        </Badge>
                    ))}
                    {item.notes && (
                        <span className="ml-2 text-xs italic text-muted-foreground">{item.notes}</span>
                    )}
                    {item.isCompleted ? (
                        <Badge variant="success" className="ml-2 align-middle">{t('status.completed')}</Badge>
                    ) : item.isScheduled ? (
                        <Badge variant="default" className="ml-2 align-middle">{t('status.scheduled')}</Badge>
                    ) : null}
                </li>
            ))}
        </ul>
    );
}

/** Los medios de envío elegidos. */
export function StudyOrderDeliveryBadges({ labels }: { labels: string[] }) {
    return (
        <div className="flex flex-wrap gap-1.5">
            {labels.map((label) => <Badge key={label} variant="outline">{label}</Badge>)}
        </div>
    );
}

// ── Traductores de códigos ───────────────────────────────────────────────────
// Lo que se guarda son códigos; lo que se muestra son etiquetas. El catálogo que
// las relaciona es el mismo que arma el formulario, así que ambas pantallas lo
// resuelven igual en vez de mostrar el código crudo, que es lo que hacía el
// detalle antes.

export function labelForModifier(options: StudyOrderFormOptions | null, code: string): string {
    return options?.modifiers.find((m) => m.code === code)?.label ?? code;
}

export function labelForDelivery(options: StudyOrderFormOptions | null, code: string): string {
    return options?.delivery.find((d) => d.code === code)?.label ?? code;
}

export function labelForText(options: StudyOrderFormOptions | null, code: string): string {
    return options?.texts.find((x) => x.code === code)?.label ?? code;
}

export default StudyOrderSummary;
