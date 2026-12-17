import type { StudyOrderReadMark, StudyOrderReviewItem } from '@/lib/types';

/**
 * Color de las marcas sobre los datos de una orden.
 *
 * En una orden leída de las fotos cada marca trae su nivel: rojo (`error`, ilegible o muy
 * dudoso), amarillo (`warn`, dudoso) u `ok` (leído con confianza, solo informa). Los puntos a
 * revisar de WhatsApp no lo traen y se ven en ámbar, como siempre (cuentan como `warn`).
 */

/** Lo que pide atención: rojo o amarillo. */
export type ReviewAlertLevel = 'warn' | 'error';

/** El peor nivel entre los puntos PENDIENTES de un dato, o null si no queda ninguno por mirar. */
export function reviewLevelOf(items: StudyOrderReviewItem[] | null | undefined): ReviewAlertLevel | null {
    const pending = (items ?? []).filter((i) => i.status === 'pending' && i.level !== 'ok');
    if (pending.length === 0) return null;
    return pending.some((i) => i.level === 'error') ? 'error' : 'warn';
}

/** Recuadro de un campo marcado: borde y fondo suave del color del nivel. */
export const REVIEW_FIELD_CLASSES: Record<ReviewAlertLevel, string> = {
    error: 'border-destructive bg-destructive/5 ring-1 ring-destructive/30',
    warn: 'border-amber-500/70 bg-amber-500/5 ring-1 ring-amber-500/30',
};

export function reviewFieldClass(items: StudyOrderReviewItem[] | null | undefined): string | undefined {
    const level = reviewLevelOf(items);
    return level ? REVIEW_FIELD_CLASSES[level] : undefined;
}

/** Color del ícono o del texto de una marca. */
export const REVIEW_TEXT_CLASSES: Record<ReviewAlertLevel, string> = {
    error: 'text-destructive',
    warn: 'text-amber-600 dark:text-amber-400',
};

/**
 * Las marcas de la lectura como puntos a revisar locales (no se guardan): rojo = bloquea el
 * guardado. Lo leído con confianza nace "confirmado": no cuenta como pendiente.
 */
export function readMarksToReviewItems(marks: StudyOrderReadMark[]): StudyOrderReviewItem[] {
    return marks.map((m) => ({
        id: m.id,
        code: m.code,
        field: m.field,
        label: m.label,
        value_read: m.value_read ?? null,
        confidence: m.confidence ?? null,
        detail: m.detail ?? null,
        section_code: m.section_code ?? null,
        source: m.source ?? null,
        blocking: m.level === 'error',
        level: m.level,
        status: m.level === 'ok' ? 'confirmed' : 'pending',
        created_at: '',
    }));
}
