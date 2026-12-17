'use client';

import * as React from 'react';
import { Check, Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

import { cn } from '@/lib/utils';
import type { StudyOrderCatalogService, StudyOrderSection } from '@/lib/types';

const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export interface StudyOrderStudySearchProps {
    sections: StudyOrderSection[];
    selected: StudyOrderCatalogService[];
    onToggle: (service: StudyOrderCatalogService) => void;
    /** Lleva el formulario hasta el estudio, donde están sus opciones. */
    onReveal: (service: StudyOrderCatalogService) => void;
    disabled?: boolean;
    /** Aviso cuando faltan estudios. */
    error?: React.ReactNode;
    invalid?: boolean;
}

/**
 * Buscador de estudios, fijo arriba del formulario, y los elegidos siempre a la vista. Busca por
 * nombre del estudio o de su sección, sin importar los acentos. Elegir uno lo agrega y lleva hasta él
 * para completar sus opciones; si ya estaba, solo lleva (se quita con su X o en el formulario).
 */
export function StudyOrderStudySearch({ sections, selected, onToggle, onReveal, disabled, error, invalid }: StudyOrderStudySearchProps) {
    const t = useTranslations('StudyOrdersPage.studySearch');
    const [query, setQuery] = React.useState('');
    const [isOpen, setIsOpen] = React.useState(false);

    const selectedIds = React.useMemo(() => new Set(selected.map((service) => service.id)), [selected]);
    const results = React.useMemo(() => {
        const words = normalize(query).split(/\s+/).filter(Boolean);
        if (words.length === 0) return [];
        return sections
            .map((section) => ({
                section,
                services: section.services.filter((service) => {
                    const text = normalize(`${service.name} ${section.name}`);
                    return words.every((word) => text.includes(word));
                }),
            }))
            .filter((group) => group.services.length > 0);
    }, [sections, query]);
    const showResults = isOpen && !!query.trim();

    const pick = (service: StudyOrderCatalogService) => {
        if (!selectedIds.has(service.id)) onToggle(service);
        setQuery('');
        onReveal(service);
    };

    return (
        <div
            className="relative z-20 flex-none space-y-2 border-b bg-card px-4 py-2.5 sm:px-5"
            data-missing-field="itemsRequired"
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setIsOpen(false); }}
        >
            {/* El filtro es propio (por palabras y sin acentos), no el difuso de cmdk. */}
            <Command shouldFilter={false} label={t('label')} className="relative h-auto overflow-visible bg-transparent">
                <div className={cn('rounded-md border focus-within:ring-2 focus-within:ring-ring [&_[cmdk-input-wrapper]]:border-b-0', invalid && 'border-destructive')}>
                    <CommandInput
                        value={query}
                        onValueChange={(next) => { setQuery(next); setIsOpen(true); }}
                        onFocus={() => setIsOpen(true)}
                        onKeyDown={(e) => {
                            if (e.key === 'Escape' && query) {
                                e.preventDefault();
                                e.stopPropagation();
                                setQuery('');
                            }
                        }}
                        placeholder={t('placeholder')}
                        aria-invalid={invalid || undefined}
                        disabled={disabled}
                        className="h-9 py-2"
                        data-help-id="study-orders.filter.study"
                    />
                </div>
                {showResults && (
                    <CommandList
                        className="absolute inset-x-0 top-full z-30 mt-1 max-h-[min(20rem,50vh)] rounded-md border bg-popover shadow-lg"
                        // Sin esto el clic saca el foco del buscador y la lista se cierra antes de elegir.
                        onMouseDown={(e) => e.preventDefault()}
                    >
                        {results.length === 0 && (
                            <p className="px-3 py-6 text-center text-sm text-muted-foreground" role="status">{t('empty', { query: query.trim() })}</p>
                        )}
                        {results.map(({ section, services }) => (
                            <CommandGroup key={section.code} heading={section.name}>
                                {services.map((service) => {
                                    const isSelected = selectedIds.has(service.id);
                                    return (
                                        <CommandItem key={service.id} value={String(service.id)} onSelect={() => pick(service)} className="cursor-pointer gap-2">
                                            {isSelected
                                                ? <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                                                : <Plus className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                                            <span className="min-w-0 flex-1">{service.name}</span>
                                            {isSelected && <span className="shrink-0 text-xs text-muted-foreground">{t('chosen')}</span>}
                                        </CommandItem>
                                    );
                                })}
                            </CommandGroup>
                        ))}
                    </CommandList>
                )}
            </Command>

            {selected.length > 0 && (
                // En el celular, una sola fila que se desliza: no le quita alto al formulario.
                <ul aria-label={t('selected')} className="flex gap-1.5 overflow-x-auto pb-0.5 sm:max-h-[4.5rem] sm:flex-wrap sm:overflow-y-auto">
                    {selected.map((service) => (
                        <li key={service.id} className="flex max-w-[16rem] shrink-0 items-center rounded-full border border-primary/30 bg-primary/10 text-xs">
                            <button
                                type="button"
                                className="min-w-0 truncate rounded-l-full py-1.5 pl-3 pr-1 text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                onClick={() => onReveal(service)}
                                title={t('goTo', { name: service.name })}
                            >
                                {service.name}
                            </button>
                            <button
                                type="button"
                                className="shrink-0 rounded-r-full py-1.5 pl-1 pr-2.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                                onClick={() => onToggle(service)}
                                disabled={disabled}
                                aria-label={t('remove', { name: service.name })}
                                title={t('remove', { name: service.name })}
                            >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            {error}
        </div>
    );
}
