'use client';

import * as React from 'react';
import { Check, UserPlus } from 'lucide-react';

import { cn } from '@/lib/utils';

/**
 * El paciente o el doctor de una orden, en una sola tarjeta: quién es y si ya está registrado.
 * Al registrarlo, el formulario se abre adentro (`children`) en vez de en un modal, así la foto de
 * la orden sigue a la vista y usable.
 */

export type PersonCardTone = 'unregistered' | 'registered' | 'registering';

interface StudyOrderPersonCardProps {
    tone: PersonCardTone;
    name: string;
    /** Debajo del nombre: cédula, teléfono... */
    meta?: React.ReactNode;
    /** Junto al nombre: el estado y las marcas de la lectura. */
    badges?: React.ReactNode;
    actions?: React.ReactNode;
    /** Falta completarlo: borde rojo. */
    invalid?: boolean;
    children?: React.ReactNode;
}

const initialsOf = (name: string) => {
    const words = name.trim().split(/\s+/).filter(Boolean);
    const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
    return letters.map((w) => w.charAt(0)).join('').toUpperCase() || '?';
};

export function StudyOrderPersonCard({ tone, name, meta, badges, actions, invalid, children }: StudyOrderPersonCardProps) {
    return (
        <div
            className={cn(
                'rounded-xl border bg-card transition-[border-color,box-shadow] duration-200 motion-reduce:transition-none',
                tone === 'registering' && 'border-primary/40 shadow-md shadow-primary/5 ring-4 ring-primary/5',
                tone === 'unregistered' && 'border-dashed border-amber-500/60',
                invalid && 'border-destructive',
            )}
        >
            <div className="flex flex-wrap items-center gap-3 p-3 sm:px-4">
                <span
                    className={cn(
                        'relative grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold',
                        tone === 'unregistered'
                            ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                            : 'bg-primary/10 text-primary',
                    )}
                    aria-hidden="true"
                >
                    {tone === 'registering' ? <UserPlus className="h-5 w-5" /> : initialsOf(name)}
                    {tone === 'registered' && (
                        <span className="absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full bg-emerald-600 text-white ring-2 ring-card">
                            <Check className="h-2.5 w-2.5" strokeWidth={3} />
                        </span>
                    )}
                </span>
                <div className="min-w-0 flex-1 basis-40">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p className="min-w-0 break-words text-sm font-semibold">{name}</p>
                        {badges}
                    </div>
                    {meta && <div className="mt-0.5 text-xs text-muted-foreground">{meta}</div>}
                </div>
                {actions && <div className="flex flex-wrap items-center gap-1.5">{actions}</div>}
            </div>
            {children && (
                <div className="border-t duration-200 animate-in fade-in slide-in-from-top-2 motion-reduce:animate-none">
                    {children}
                </div>
            )}
        </div>
    );
}

export default StudyOrderPersonCard;
