'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { StudyOrderImages } from './study-order-images';
import { StudyOrderPeople } from './study-order-people';
import {
    StudyOrderDeliveryBadges, StudyOrderItemList, labelForDelivery, labelForModifier, labelForText,
    type StudyOrderSummarySection,
} from './study-order-summary';

import { cn } from '@/lib/utils';
import type { StudyOrder, StudyOrderFormOptions, StudyOrderImage } from '@/lib/types';
import { getStudyOrderFormOptions } from '@/services/study-orders';

/** Estable: las miniaturas se recargan si cambia la lista. */
const NO_IMAGES: StudyOrderImage[] = [];

export interface StudyOrderOverviewProps {
    order: StudyOrder;
    /** Ofrece abrir la ficha del paciente. */
    canOpenPatient?: boolean;
}

/**
 * Pestaña "Orden" del detalle: cómo entró y cómo se entrega, para quién es, qué se pidió y la orden
 * en papel al costado. Las columnas dependen del ancho del panel y no del de la pantalla: el panel
 * se puede angostar, y también se abre sobre el tablero y desde la agenda.
 *
 * El catálogo que traduce los códigos es el mismo que arma el formulario, así que se lee igual que
 * al cargarla.
 */
export function StudyOrderOverview({ order, canOpenPatient }: StudyOrderOverviewProps) {
    const t = useTranslations('StudyOrdersPage');
    const [options, setOptions] = React.useState<StudyOrderFormOptions | null>(null);

    React.useEffect(() => {
        let cancelled = false;
        void getStudyOrderFormOptions().then((fetched) => {
            if (!cancelled) setOptions(fetched);
        });
        return () => { cancelled = true; };
    }, []);

    /**
     * Las líneas guardadas, agrupadas por sección. Se recorre el catálogo y no
     * las líneas para respetar el orden del formulario; una sección cuyo código
     * ya no exista en el catálogo se agrega igual al final, con su código por
     * nombre, para que una orden vieja no pierda contenido en pantalla.
     */
    const sections = React.useMemo<StudyOrderSummarySection[]>(() => {
        const itemsByCode = new Map<string, StudyOrder['items']>();
        for (const item of order.items) {
            const bucket = itemsByCode.get(item.section_code);
            if (bucket) bucket.push(item);
            else itemsByCode.set(item.section_code, [item]);
        }

        const toSummary = (code: string, name: string, color?: string | null): StudyOrderSummarySection => ({
            code,
            name,
            color,
            teeth: order.regions?.[code] ?? [],
            items: (itemsByCode.get(code) ?? []).map((item) => ({
                id: item.id,
                name: item.service_name,
                modifiers: Object.values(item.modifiers ?? {}).flat()
                    .map((mod) => labelForModifier(options, mod)),
                notes: item.notes,
                isCancelled: item.is_cancelled,
                isScheduled: item.is_scheduled,
                isCompleted: item.is_completed,
            })),
        });

        const known = options?.sections ?? [];
        const knownCodes = new Set(known.map((s) => s.code));
        const orphanCodes = [...itemsByCode.keys(), ...Object.keys(order.regions ?? {})]
            .filter((code) => !knownCodes.has(code));

        return [
            ...known.map((section) => toSummary(section.code, section.name, section.color)),
            ...Array.from(new Set(orphanCodes)).map((code) => toSummary(code, code)),
        ].filter((section) => section.items.length > 0 || section.teeth.length > 0);
    }, [order, options]);

    const texts = React.useMemo(
        () => Object.entries(order.texts ?? {})
            .filter(([, value]) => (value ?? '').trim())
            .map(([code, value]) => ({ label: labelForText(options, code), value })),
        [order.texts, options],
    );

    const deliveryLabels = (order.delivery_methods ?? []).map((code) => labelForDelivery(options, code));
    const images = order.images ?? NO_IMAGES;
    const hasPaperOrder = images.length > 0 || order.has_no_back === true;
    const notes = order.clinical_notes?.trim();

    return (
        <div className="[container-type:inline-size]">
            <div className="space-y-3">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border p-3 [@container(min-width:560px)]:grid-cols-3">
                    <Field label={t('form.preferredSede')}>{order.preferred_sede_name || '—'}</Field>
                    <Field label={t('channel.label')}>{t(`channel.${order.channel ?? 'none'}`)}</Field>
                    <Field label={t('form.deliverySection')} className="col-span-2 [@container(min-width:560px)]:col-span-1">
                        {deliveryLabels.length > 0 ? <StudyOrderDeliveryBadges labels={deliveryLabels} /> : '—'}
                    </Field>
                </dl>

                <StudyOrderPeople order={order} canOpenRecord={canOpenPatient} />

                <div className={cn('grid gap-3', hasPaperOrder && '[@container(min-width:720px)]:grid-cols-[minmax(0,1fr)_13rem]')}>
                    <section className="min-w-0 rounded-lg border">
                        <h4 className="px-3 pt-3 text-xs uppercase tracking-wide text-muted-foreground">{t('columns.items')}</h4>
                        {sections.length === 0 ? (
                            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                                {order.status === 'draft' ? t('form.noServicesYet') : t('form.noServicesSelected')}
                            </p>
                        ) : (
                            <div className="divide-y">
                                {sections.map((section) => (
                                    <div key={section.code} className="p-3">
                                        <div className="flex items-center gap-2">
                                            <span
                                                aria-hidden="true"
                                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                                style={{ backgroundColor: section.color || 'hsl(var(--muted-foreground))' }}
                                            />
                                            <p className="min-w-0 text-sm font-semibold">{section.name}</p>
                                        </div>
                                        <StudyOrderItemList items={section.items} className="mt-1.5 pl-[18px]" />
                                        {section.teeth.length > 0 && (
                                            <div className="mt-2 flex flex-wrap items-center gap-1 pl-[18px]">
                                                <span className="mr-1 text-xs text-muted-foreground">{t('form.regionsLabel')}</span>
                                                {section.teeth.map((tooth) => (
                                                    <span key={tooth} className="rounded border border-primary/30 bg-primary/10 px-1.5 text-xs font-medium leading-5 tabular-nums text-primary">
                                                        {tooth}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                        {(texts.length > 0 || notes) && (
                            <dl className="space-y-2 border-t p-3">
                                {texts.map((entry) => <Field key={entry.label} label={entry.label}>{entry.value}</Field>)}
                                {notes && <Field label={t('form.clinicalNotes')}>{notes}</Field>}
                            </dl>
                        )}
                    </section>

                    {hasPaperOrder && (
                        <StudyOrderImages orderId={order.id} images={images} hasNoBack={order.has_no_back === true} />
                    )}
                </div>
            </div>
        </div>
    );
}

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
    return (
        <div className={cn('min-w-0 space-y-0.5', className)}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="whitespace-pre-wrap break-words text-sm">{children}</dd>
        </div>
    );
}

export default StudyOrderOverview;
