'use client';

import * as React from 'react';
import { LayoutList, SquareKanban } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';

export type ViewMode = 'list' | 'board';

/** La vista elegida, recordada en el navegador. Arranca en lista. */
export function useViewMode(storageKey: string): [ViewMode, (mode: ViewMode) => void] {
    const [mode, setModeState] = React.useState<ViewMode>('list');
    React.useEffect(() => {
        try {
            const stored = localStorage.getItem(storageKey);
            if (stored === 'list' || stored === 'board') setModeState(stored);
        } catch { /* sin storage: lista */ }
    }, [storageKey]);
    const setMode = React.useCallback((next: ViewMode) => {
        setModeState(next);
        try { localStorage.setItem(storageKey, next); } catch { /* sin storage */ }
    }, [storageKey]);
    return [mode, setMode];
}

interface ViewModeSwitchProps {
    value: ViewMode;
    onChange: (mode: ViewMode) => void;
    'data-help-id'?: string;
}

/** Lista o Tablero. */
export function ViewModeSwitch({ value, onChange, 'data-help-id': helpId }: ViewModeSwitchProps) {
    const t = useTranslations('Board.view');
    const options: { mode: ViewMode; icon: React.ComponentType<{ className?: string }>; label: string }[] = [
        { mode: 'list', icon: LayoutList, label: t('list') },
        { mode: 'board', icon: SquareKanban, label: t('board') },
    ];
    return (
        // Resaltado con el color de la marca: es lo que cambia toda la pantalla, tiene que verse.
        <div
            data-help-id={helpId}
            className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg border border-primary/30 bg-primary/5 p-1 shadow-sm"
            role="group"
            aria-label={t('label')}
        >
            {options.map(({ mode, icon: Icon, label }) => (
                <button
                    key={mode}
                    type="button"
                    aria-pressed={value === mode}
                    title={label}
                    onClick={() => onChange(mode)}
                    className={cn(
                        'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        value === mode
                            ? 'bg-primary text-primary-foreground shadow'
                            : 'text-primary/80 hover:bg-primary/10 hover:text-primary',
                    )}
                >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">{label}</span>
                </button>
            ))}
        </div>
    );
}
