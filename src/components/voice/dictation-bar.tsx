'use client';

import * as React from 'react';
import { Check, CircleAlert, CircleHelp, Loader2, Mic, Minus, Plus, Square, Undo2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

import { cn } from '@/lib/utils';

/**
 * Botón «Dictar» y barra de lo que va entendiendo el dictado de un formulario. Los textos salen de
 * `namespace` (p. ej. `StudyOrdersPage.dictation`), que tiene que tener las mismas claves en cada
 * formulario: start, stop, listening, question.*, note.*, examples.*…
 */

export type DictationOutcome = 'added' | 'removed' | 'set' | 'same' | 'absent';

/** Lo que la barra necesita de un dictado (el hook de cada formulario lo devuelve). */
export interface DictationBarModel<E> {
    isSupported: boolean;
    isListening: boolean;
    interim: string;
    error: string | null;
    isOpen: boolean;
    isThinking: boolean;
    feedback: { heard: string; changes: { edit: E; outcome: DictationOutcome }[]; leftover: string; note: string | null; subject: string } | null;
    question: { kind: string; heard: string; hasMore: boolean; choices: { label: string; detail?: string }[] } | null;
    pendingQuestions: number;
    searching: string[];
    canUndo: boolean;
    describeEdit: (edit: E) => string;
    toggle: () => void;
    close: () => void;
    undo: () => void;
    answer: (choice: number | null) => void;
}

export function DictationButton<E>({ dictation, namespace, helpId, disabled }: {
    dictation: DictationBarModel<E>; namespace: string; helpId: string; disabled?: boolean;
}) {
    const t = useTranslations(namespace);
    const { isListening, isSupported } = dictation;
    const label = isListening ? t('stop') : t('start');
    return (
        <Button
            type="button"
            variant={isListening ? 'destructive' : 'outline'}
            className="shrink-0 px-3"
            aria-pressed={isListening}
            aria-label={label}
            title={!isSupported ? t('unsupported') : isListening ? label : t('startHint')}
            disabled={disabled || !isSupported}
            onClick={dictation.toggle}
            data-help-id={helpId}
        >
            {isListening
                ? <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                : <Mic className="h-4 w-4" aria-hidden="true" />}
            <span className="hidden sm:inline">{label}</span>
        </Button>
    );
}

const OUTCOME_ICON = { added: Plus, removed: Minus, set: Check, same: Check, absent: Minus } as const;

function ChangeChip({ outcome, label, namespace }: { outcome: DictationOutcome; label: string; namespace: string }) {
    const t = useTranslations(namespace);
    const Icon = OUTCOME_ICON[outcome];
    const isNoop = outcome === 'same' || outcome === 'absent';
    return (
        <li
            className={cn(
                'inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium',
                isNoop ? 'border-dashed text-muted-foreground'
                    : outcome === 'removed' ? 'border-destructive/40 bg-destructive/10 text-destructive'
                        : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
            )}
        >
            <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="sr-only">{t(`outcome.${outcome}`)}: </span>
            <span className="truncate">{label}</span>
            {isNoop && <span className="shrink-0 font-normal">({t(`outcome.${outcome}`)})</span>}
        </li>
    );
}

/**
 * Lo que va entendiendo el dictado, bajo la cabecera del formulario: lo que se está diciendo, qué
 * cambió y la pregunta si algo quedó dudoso. Al detener queda a la vista hasta cerrarla, para poder
 * revisar y deshacer lo último.
 */
export function DictationBar<E>({ dictation, namespace, examples, testId, helpId }: {
    dictation: DictationBarModel<E>;
    namespace: string;
    /** Claves de `examples.*` que se muestran en «Qué se puede decir». */
    examples: readonly string[];
    testId: string;
    helpId: string;
}) {
    const t = useTranslations(namespace);
    const { isListening, interim, error, feedback, question, searching } = dictation;
    if (!dictation.isOpen) return null;

    const isNotUnderstood = !!feedback && !feedback.note && feedback.changes.length === 0 && !question && searching.length === 0 && !!feedback.heard;
    const note = feedback?.note ? t(`note.${feedback.note}`, { name: feedback.subject }) : '';
    const isMissing = question?.kind === 'patientMissing' || question?.kind === 'doctorMissing';
    /** Se contesta sí o no: una sola opción para confirmar, o quitar algo. */
    const isYesNo = question?.kind === 'confirm' || question?.kind === 'removeItem';

    return (
        <div className="flex-none space-y-2 border-b bg-muted/30 px-4 py-2 text-sm sm:px-5" data-testid={testId} data-help-id={helpId}>
            <div className="flex items-start gap-3">
                <div className="flex min-h-7 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
                    {error ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-destructive" role="alert">
                            <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                            {t(`error.${error}`)}
                        </span>
                    ) : (
                        <span className={cn('inline-flex shrink-0 items-center gap-2 font-medium', !isListening && 'text-muted-foreground')}>
                            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                                {isListening && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-60 motion-reduce:animate-none" />}
                                <span className={cn('relative inline-flex h-2.5 w-2.5 rounded-full', isListening ? 'bg-destructive' : 'bg-muted-foreground/40')} />
                            </span>
                            {isListening ? t('listening') : t('stopped')}
                        </span>
                    )}
                    {interim ? (
                        <span className="min-w-0 break-words italic text-muted-foreground" aria-hidden="true">{interim}…</span>
                    ) : (
                        // Se anuncia el resultado de cada frase, no lo que se va diciendo.
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5" aria-live="polite" data-testid={`${testId}-result`}>
                            {searching.map((said) => (
                                <span key={said} className="inline-flex items-center gap-1.5 text-muted-foreground">
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                    {t('searching', { name: said ?? '' })}
                                </span>
                            ))}
                            {!feedback && isListening && !question && <span className="text-muted-foreground">{t('hint')}</span>}
                            {feedback && feedback.changes.length > 0 && (
                                <ul className="flex min-w-0 flex-wrap items-center gap-1.5">
                                    {feedback.changes.map((change, i) => (
                                        <ChangeChip key={`${i}-${change.outcome}`} outcome={change.outcome} label={dictation.describeEdit(change.edit)} namespace={namespace} />
                                    ))}
                                </ul>
                            )}
                            {note && (
                                <span className={cn('inline-flex items-center gap-1.5', feedback?.note === 'agentProposal' ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                                    {dictation.isThinking && feedback?.note === 'thinking' && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                                    {note}
                                </span>
                            )}
                            {isNotUnderstood ? (
                                <span className="break-words text-muted-foreground">{t('notUnderstood', { text: feedback.heard })}</span>
                            ) : feedback && feedback.changes.length > 0 && feedback.leftover && (
                                <span className="break-words text-xs text-amber-700 dark:text-amber-400">{t('leftover', { text: feedback.leftover })}</span>
                            )}
                        </div>
                    )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                    <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" disabled={!dictation.canUndo} onClick={dictation.undo} title={t('undo')} aria-label={t('undo')}>
                        <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">{t('undo')}</span>
                    </Button>
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button type="button" size="icon" variant="ghost" className="h-7 w-7" aria-label={t('examples.title')} title={t('examples.title')}>
                                <CircleHelp className="h-4 w-4" aria-hidden="true" />
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent align="end" className="w-80 space-y-2 text-sm">
                            <p className="font-medium">{t('examples.title')}</p>
                            <ul className="space-y-1.5 text-muted-foreground">
                                {examples.map((key) => <li key={key}>{t(`examples.${key}`)}</li>)}
                            </ul>
                            <p className="border-t pt-2 text-xs text-muted-foreground">{t('examples.manual')}</p>
                        </PopoverContent>
                    </Popover>
                    {!isListening && (
                        <Button type="button" size="icon" variant="ghost" className="h-7 w-7" onClick={dictation.close} aria-label={t('close')} title={t('close')}>
                            <X className="h-4 w-4" aria-hidden="true" />
                        </Button>
                    )}
                </div>
            </div>

            {question && (
                <div className="flex flex-wrap items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2" role="group" aria-label={t('question.label')}>
                    <p className="mr-1 font-medium" aria-live="polite">
                        {t(`question.${question.kind}`, { heard: question.heard, name: question.choices[0]?.label ?? '' })}
                        {question.hasMore && <span className="ml-1 font-normal text-muted-foreground">{t(`question.more.${question.kind === 'doctor' ? 'doctor' : 'patient'}`)}</span>}
                    </p>
                    {dictation.pendingQuestions > 1 && (
                        <span
                            className="order-last ml-auto rounded-full border border-amber-500/40 px-2 py-0.5 text-[11px] font-medium tabular-nums text-amber-700 dark:text-amber-400"
                            title={t('question.pendingHint')}
                        >
                            {t('question.pending', { count: dictation.pendingQuestions - 1 })}
                        </span>
                    )}
                    {question.choices.map((choice, i) => (
                        <Button
                            key={i}
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-auto min-h-8 whitespace-normal py-1 text-left"
                            onClick={() => dictation.answer(i)}
                        >
                            {isYesNo ? t('question.yes') : choice.label}
                            {!isYesNo && choice.detail && <span className="font-normal text-muted-foreground">{choice.detail}</span>}
                        </Button>
                    ))}
                    <Button type="button" size="sm" variant="ghost" className="h-8" onClick={() => dictation.answer(null)}>
                        {isYesNo ? t('question.no') : isMissing ? t('close') : t('question.none')}
                    </Button>
                </div>
            )}
        </div>
    );
}
