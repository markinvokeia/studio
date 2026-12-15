'use client';

import * as React from 'react';
import { Ban, Check } from 'lucide-react';

import { cn } from '@/lib/utils';

export interface Stage {
    id: string;
    label: string;
    /** Se puede saltear y no se pasó por ahí: aunque haya quedado atrás, no se marca como hecha. */
    skipped?: boolean;
}

export interface StageStepperProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
    title: string;
    stages: Stage[];
    /** La etapa actual; cancelada, hasta dónde había llegado. */
    currentIndex: number;
    /** Cancelada: el aviso de arriba, con el motivo si lo hay. */
    cancelled?: { label: string; reason?: string | null } | null;
}

/** Las etapas de una orden o solicitud en una línea. */
export const StageStepper = React.forwardRef<HTMLElement, StageStepperProps>(
    ({ title, stages, currentIndex, cancelled, className, ...props }, ref) => {
        const isCancelled = !!cancelled;

        // Que la etapa actual se vea aunque la línea no entre entera. Se mueve solo la línea, no la página.
        const lineRef = React.useRef<HTMLOListElement>(null);
        const currentRef = React.useRef<HTMLLIElement>(null);
        React.useEffect(() => {
            const line = lineRef.current;
            const step = currentRef.current;
            if (line && step) line.scrollLeft = step.offsetLeft - (line.clientWidth - step.clientWidth) / 2;
        }, [currentIndex]);

        return (
            <section ref={ref} aria-label={title} className={cn('space-y-2.5 rounded-lg border p-3', className)} {...props}>
                {cancelled && (
                    <div className="flex items-start gap-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                        <Ban className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                            <p className="font-medium">{cancelled.label}</p>
                            {cancelled.reason && <p className="whitespace-pre-wrap break-words">{cancelled.reason}</p>}
                        </div>
                    </div>
                )}

                <ol
                    ref={lineRef}
                    className="relative flex overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                    {stages.map((stage, index) => {
                        const isCurrent = !isCancelled && index === currentIndex;
                        const isPast = index < currentIndex || (isCancelled && index === currentIndex);
                        const isDone = isPast && !stage.skipped;
                        const reachedLine = index <= currentIndex;
                        return (
                            <li
                                key={stage.id}
                                ref={index === currentIndex ? currentRef : undefined}
                                aria-current={isCurrent ? 'step' : undefined}
                                className="relative min-w-[4.25rem] flex-1 px-0.5 text-center"
                            >
                                {index > 0 && (
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            'absolute right-1/2 top-[11px] h-0.5 w-full transition-colors duration-300 motion-reduce:transition-none',
                                            reachedLine ? (isCancelled ? 'bg-destructive/40' : 'bg-primary') : 'bg-border',
                                        )}
                                    />
                                )}
                                <span
                                    aria-hidden="true"
                                    className={cn(
                                        'relative z-10 mx-auto grid h-6 w-6 place-items-center rounded-full border-2 bg-card text-[11px] font-semibold tabular-nums transition-colors duration-300 motion-reduce:transition-none',
                                        isCurrent && 'border-primary bg-primary text-primary-foreground ring-4 ring-primary/15',
                                        isDone && !isCancelled && 'border-primary text-primary',
                                        isDone && isCancelled && 'border-destructive/40 text-destructive',
                                        !isCurrent && !isDone && 'border-border text-muted-foreground',
                                    )}
                                >
                                    {isDone ? <Check className="h-3.5 w-3.5" /> : index + 1}
                                </span>
                                <p className={cn('mt-1 text-[11px] leading-tight', isCurrent ? 'font-semibold text-primary' : !isDone && 'text-muted-foreground')}>
                                    {stage.label}
                                </p>
                            </li>
                        );
                    })}
                </ol>
            </section>
        );
    },
);
StageStepper.displayName = 'StageStepper';
