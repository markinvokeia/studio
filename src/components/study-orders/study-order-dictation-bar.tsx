'use client';

import { DictationBar, DictationButton } from '@/components/voice/dictation-bar';

import type { StudyOrderDictation } from './use-study-order-dictation';

const NAMESPACE = 'StudyOrdersPage.dictation';
const EXAMPLES = ['patient', 'doctor', 'study', 'teeth', 'option', 'fix', 'delivery', 'sede', 'notes', 'review', 'undo'] as const;

/** "Dictar" en la cabecera de la orden: un clic empieza a escuchar y otro lo detiene. */
export function StudyOrderDictationButton({ dictation, disabled }: { dictation: StudyOrderDictation; disabled?: boolean }) {
    return <DictationButton dictation={dictation} namespace={NAMESPACE} helpId="study-orders.btn.dictate" disabled={disabled} />;
}

/** Lo que va entendiendo el dictado, bajo la cabecera de la orden. */
export function StudyOrderDictationBar({ dictation }: { dictation: StudyOrderDictation }) {
    return <DictationBar dictation={dictation} namespace={NAMESPACE} examples={EXAMPLES} testId="study-order-dictation" helpId="study-orders.section.dictation" />;
}
