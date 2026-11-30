'use client';

import * as React from 'react';
import { AlertTriangle, Check, CheckCircle2, LocateFixed, MessageSquarePlus, Pencil, RotateCcw, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';

import { hasSource, useReviewActions, useReviewLocate } from './review-locate';
import { REVIEW_TEXT_CLASSES } from './review-level';
import { useReviewItemActions, useReviewUpdateToast } from './use-review-item-actions';

import { useAsyncAction } from '@/hooks/use-async-action';
import { cn, formatDateTime } from '@/lib/utils';
import type { StudyOrderReviewItem, StudyOrderReviewStatus } from '@/lib/types';
import { updateStudyOrderReviewItems } from '@/services/study-orders';

/**
 * Puntos a revisar de una orden: lo que el agente de WhatsApp no tuvo claro al leerla (lectura
 * dudosa, estudio fuera del catálogo, dato ilegible, falta el dorso...). Cada uno se mira contra el
 * original y se marca confirmado, corregido o descartado; queda quién y cuándo.
 *
 * En el borrador creado al derivar los puntos son bloqueantes: la orden no se envía con alguno
 * pendiente. En una orden que el agente agendó solo son una lista de verificación.
 *
 * Con dos o más pendientes se pueden seleccionar y marcar juntos (misma resolución y misma nota).
 * La selección es explícita, punto por punto o con "seleccionar pendientes": no hay un "confirmar
 * todo" de un clic, porque la idea es haber mirado cada uno contra el original.
 *
 * Si el asistente dijo dónde leyó el dato (`source`), se muestra la parte del formulario y lo que
 * dice ahí, y con los originales a la vista "Ver en el original" lleva a ese lugar (también al
 * elegir el punto para marcarlo en lote).
 */

export interface StudyOrderReviewListProps {
    orderId: string;
    items: StudyOrderReviewItem[];
    /** Sin permiso (o con la orden anulada) la lista es de solo lectura. */
    canReview: boolean;
    /** Después de marcar un punto: el padre recarga la orden (y con ella el bloqueo de envío). */
    onChanged?: () => void | Promise<void>;
    /** `plain`: sin título ni ayuda, para cuando quien la usa pone su propio encabezado. */
    variant?: 'full' | 'plain';
    /** Botones a la derecha del título (solo en `full`). */
    headerActions?: React.ReactNode;
    className?: string;
}

/** Cuántos puntos bloqueantes quedan sin revisar. */
export function countPendingBlocking(items: StudyOrderReviewItem[] | null | undefined): number {
    return (items ?? []).filter((i) => i.blocking && i.status === 'pending').length;
}

export const KNOWN_REVIEW_CODES = new Set([
    'handoff_reason', 'low_confidence', 'not_in_catalog', 'unreadable',
    'unplaced', 'possibly_incomplete', 'no_signature', 'old_order',
    'read_failed', 'invalid_document', 'patient_match', 'duplicate',
]);


export function StudyOrderReviewList({ orderId, items, canReview, onChanged, variant = 'full', headerActions, className }: StudyOrderReviewListProps) {
    const t = useTranslations('StudyOrdersPage.review');
    const notifyUpdated = useReviewUpdateToast();
    const locate = useReviewLocate();
    // Con el asistente de órdenes las acciones se comparten con la tarjeta sobre el original.
    const ownActions = useReviewItemActions(orderId, onChanged);
    const actions = useReviewActions() ?? ownActions;
    /** Notas en curso, por punto. Se abre el campo solo si la persona quiere dejar una. */
    const [notes, setNotes] = React.useState<Record<string, string>>({});
    const [noteOpen, setNoteOpen] = React.useState<Record<string, boolean>>({});
    /** Puntos elegidos para marcar en lote. Solo cuentan los que siguen pendientes. */
    const [selected, setSelected] = React.useState<ReadonlySet<string>>(() => new Set());
    const [bulkNote, setBulkNote] = React.useState('');
    const [bulkNoteOpen, setBulkNoteOpen] = React.useState(false);

    const pendingIds = React.useMemo(() => items.filter((i) => i.status === 'pending').map((i) => i.id), [items]);
    const selectedIds = React.useMemo(() => pendingIds.filter((id) => selected.has(id)), [pendingIds, selected]);

    /** Lo ya marcado deja de estar seleccionado y pierde la nota en curso. */
    const forget = (itemIds: string[]) => {
        const done = new Set(itemIds);
        const keep = <T,>(prev: Record<string, T>) =>
            Object.fromEntries(Object.entries(prev).filter(([id]) => !done.has(id))) as Record<string, T>;
        setNotes(keep);
        setNoteOpen(keep);
        setSelected((prev) => new Set([...prev].filter((id) => !done.has(id))));
    };

    const mark = async (item: StudyOrderReviewItem, status: StudyOrderReviewStatus) => {
        const result = await actions.mark(item, status, notes[item.id]);
        if (result) forget(result.item_ids);
    };

    const bulk = useAsyncAction(
        async (ids: string[], status: Exclude<StudyOrderReviewStatus, 'pending'>) => ({
            result: actions.markMany
                ? await actions.markMany(ids, status, bulkNote)
                : await updateStudyOrderReviewItems({ orderId, itemIds: ids, status, note: bulkNote }),
            requested: ids.length,
        }),
        {
            onSuccess: async ({ result, requested }) => {
                setBulkNote('');
                setBulkNoteOpen(false);
                notifyUpdated(result, requested);
                forget(result.item_ids);
                await onChanged?.();
            },
            errorTitle: t('toast.error'),
        },
    );

    /** Elegir un punto también lo señala en el original, como "Ver en el original". */
    const toggleSelected = (item: StudyOrderReviewItem, checked: boolean) => {
        const id = item.id;
        if (checked && locate && hasSource(item)) locate(item);
        setSelected((prev) => {
            const next = new Set(prev);
            if (checked) next.add(id);
            else next.delete(id);
            return next;
        });
    };

    if (items.length === 0) return null;

    const pending = items.filter((i) => i.status === 'pending');
    const pendingBlocking = countPendingBlocking(items);
    /** Con un solo pendiente el lote no aporta nada: quedan los botones de siempre. */
    const selectable = canReview && pending.length >= 2;
    const allSelected = selectedIds.length === pending.length;
    const anyBusy = bulk.isPending || actions.hasPending;

    return (
        <section className={cn('space-y-3', className)} aria-label={t('title')}>
            {variant === 'full' && (<>
            <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold">{t('title')}</h3>
                {pending.length > 0 ? (
                    <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
                        {t('pendingCount', { count: pending.length })}
                    </Badge>
                ) : (
                    <Badge variant="success" className="px-1.5 py-0 text-[10px]">{t('allReviewed')}</Badge>
                )}
                {headerActions && <div className="ml-auto flex items-center gap-1.5">{headerActions}</div>}
            </div>
            <p className="text-xs text-muted-foreground">
                {pendingBlocking > 0 ? t('blockingHelp', { count: pendingBlocking }) : t('help')}
            </p>
            </>)}

            {selectable && (
                <div className="space-y-2 rounded-lg border bg-muted/40 px-3 py-2">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <label className="flex cursor-pointer items-center gap-2 text-sm">
                            <Checkbox
                                checked={allSelected ? true : selectedIds.length > 0 ? 'indeterminate' : false}
                                onCheckedChange={(checked) => setSelected(checked === true ? new Set(pendingIds) : new Set())}
                                disabled={anyBusy}
                            />
                            {selectedIds.length > 0
                                ? t('bulk.selected', { count: selectedIds.length })
                                : t('bulk.selectPending', { count: pending.length })}
                        </label>
                        {selectedIds.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
                                <Button size="sm" variant="outline" className="h-7 px-2 text-xs"
                                    loading={bulk.isPending} disabled={anyBusy}
                                    onClick={() => void bulk.run(selectedIds, 'confirmed')}>
                                    <Check className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                                    {t('actions.confirm')}
                                </Button>
                                <Button size="sm" variant="outline" className="h-7 px-2 text-xs"
                                    disabled={anyBusy}
                                    onClick={() => void bulk.run(selectedIds, 'corrected')}>
                                    <Pencil className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                                    {t('actions.corrected')}
                                </Button>
                                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs"
                                    disabled={anyBusy}
                                    onClick={() => void bulk.run(selectedIds, 'dismissed')}>
                                    <X className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                                    {t('actions.dismiss')}
                                </Button>
                                {!bulkNoteOpen && (
                                    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-muted-foreground"
                                        disabled={anyBusy}
                                        onClick={() => setBulkNoteOpen(true)}>
                                        <MessageSquarePlus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                                        {t('actions.addNote')}
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>
                    {selectedIds.length > 0 && bulkNoteOpen && (
                        <Input
                            value={bulkNote}
                            onChange={(e) => setBulkNote(e.target.value)}
                            placeholder={t('bulk.notePlaceholder')}
                            maxLength={500}
                            disabled={anyBusy}
                            className="h-8 text-sm"
                            aria-label={t('bulk.notePlaceholder')}
                        />
                    )}
                </div>
            )}

            <ul className="space-y-2">
                {items.map((item) => {
                    const isPending = item.status === 'pending';
                    const busy = actions.isPending(item.id) || bulk.isPending;
                    const codeLabel = KNOWN_REVIEW_CODES.has(item.code) ? t(`code.${item.code}` as never) : item.code;
                    return (
                        <li
                            key={item.id}
                            className={cn(
                                'rounded-lg border p-3 text-sm',
                                isPending && item.level === 'error' && 'border-destructive/50 bg-destructive/5',
                                isPending && item.level !== 'error' && (item.blocking || item.level) && 'border-amber-500/50 bg-amber-500/5',
                                !isPending && 'bg-muted/30',
                                selectable && isPending && selected.has(item.id) && 'ring-1 ring-primary/40',
                            )}
                        >
                            <div className="flex items-start gap-2">
                                {selectable && (
                                    isPending ? (
                                        <Checkbox
                                            className="mt-0.5"
                                            checked={selected.has(item.id)}
                                            onCheckedChange={(checked) => toggleSelected(item, checked === true)}
                                            disabled={busy}
                                            aria-label={t('bulk.selectItem', { label: item.label })}
                                        />
                                    ) : (
                                        <span className="w-4 shrink-0" aria-hidden="true" />
                                    )
                                )}
                                {isPending ? (
                                    <AlertTriangle className={cn('mt-0.5 h-4 w-4 shrink-0', REVIEW_TEXT_CLASSES[item.level === 'error' ? 'error' : 'warn'])} aria-hidden="true" />
                                ) : (
                                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                                )}
                                <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                        <span className="font-medium">{codeLabel}</span>
                                        {isPending && item.level === 'error' && (
                                            <Badge variant="outline" className="border-destructive/50 px-1.5 py-0 text-[10px] text-destructive">
                                                {t('blocksSave')}
                                            </Badge>
                                        )}
                                        {isPending && item.blocking && !item.level && (
                                            <Badge variant="outline" className="border-amber-500/50 px-1.5 py-0 text-[10px] text-amber-700 dark:text-amber-400">
                                                {t('blocking')}
                                            </Badge>
                                        )}
                                        {locate && hasSource(item) && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="ml-auto h-6 px-1.5 text-xs text-primary"
                                                onClick={() => locate(item)}
                                            >
                                                <LocateFixed className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                                                {t('locate')}
                                            </Button>
                                        )}
                                    </div>
                                    {/* `label` y `detail` los escribe el agente: van tal cual, en el idioma de la orden. */}
                                    <p className="break-words text-muted-foreground">
                                        {item.label}
                                        {item.value_read && (
                                            <>: <span className="font-mono text-foreground">{item.value_read}</span></>
                                        )}
                                    </p>
                                    {item.detail && <p className="break-words text-xs text-muted-foreground">{item.detail}</p>}
                                    {(item.source?.zone || item.source?.quote) && (
                                        <p className="break-words text-xs text-muted-foreground">
                                            {t('sourceWhere')}{' '}
                                            {item.source?.zone}
                                            {item.source?.zone && item.source?.quote && ' · '}
                                            {item.source?.quote && <span className="italic">“{item.source.quote}”</span>}
                                        </p>
                                    )}

                                    {!isPending && (
                                        <p className="text-xs text-muted-foreground">
                                            {t(`status.${item.status}` as never)}
                                            {item.reviewed_by_name && ` · ${item.reviewed_by_name}`}
                                            {item.reviewed_at && ` · ${formatDateTime(item.reviewed_at)}`}
                                            {item.resolution_note && <> · <span className="italic">{item.resolution_note}</span></>}
                                        </p>
                                    )}

                                    {canReview && isPending && noteOpen[item.id] && (
                                        <Input
                                            value={notes[item.id] ?? ''}
                                            onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                                            placeholder={t('notePlaceholder')}
                                            maxLength={500}
                                            disabled={busy}
                                            className="h-8 text-sm"
                                            aria-label={t('notePlaceholder')}
                                        />
                                    )}

                                    {canReview && (
                                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                            {isPending ? (
                                                <>
                                                    <Button size="sm" variant="outline" className="h-7 px-2 text-xs"
                                                        loading={busy} disabled={busy}
                                                        onClick={() => void mark(item, 'confirmed')}>
                                                        <Check className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                                                        {t('actions.confirm')}
                                                    </Button>
                                                    <Button size="sm" variant="outline" className="h-7 px-2 text-xs"
                                                        disabled={busy}
                                                        onClick={() => void mark(item, 'corrected')}>
                                                        <Pencil className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                                                        {t('actions.corrected')}
                                                    </Button>
                                                    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs"
                                                        disabled={busy}
                                                        onClick={() => void mark(item, 'dismissed')}>
                                                        <X className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                                                        {t('actions.dismiss')}
                                                    </Button>
                                                    {!noteOpen[item.id] && (
                                                        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-muted-foreground"
                                                            disabled={busy}
                                                            onClick={() => setNoteOpen((prev) => ({ ...prev, [item.id]: true }))}>
                                                            <MessageSquarePlus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                                                            {t('actions.addNote')}
                                                        </Button>
                                                    )}
                                                </>
                                            ) : (
                                                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-muted-foreground"
                                                    loading={busy} disabled={busy}
                                                    onClick={() => void mark(item, 'pending')}>
                                                    <RotateCcw className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                                                    {t('actions.reopen')}
                                                </Button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

export default StudyOrderReviewList;
