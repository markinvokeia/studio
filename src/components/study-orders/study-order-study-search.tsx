'use client';

import * as React from 'react';
import { Check, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

import type { StudyOrderCatalogService, StudyOrderSection } from '@/lib/types';

const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export interface StudyOrderStudySearchProps {
    sections: StudyOrderSection[];
    /** Ids ya elegidos (el mapa de la selección o un conjunto). */
    selectedIds: { has: (id: string) => boolean };
    onAdd: (service: StudyOrderCatalogService) => void;
    /** Lleva el formulario hasta el estudio, donde están sus opciones. */
    onReveal: (service: StudyOrderCatalogService) => void;
    disabled?: boolean;
    /** Pone el foco en el buscador al desplegarlo. */
    autoFocus?: boolean;
    className?: string;
}

/**
 * Acceso directo a un estudio, en la cabecera del formulario. Busca por nombre del estudio o de su
 * sección, sin importar los acentos. Elegir uno lo agrega y lleva hasta él para completar sus opciones;
 * si ya estaba, solo lleva. Se quita desde su casilla: lo elegido se ve en el riel y en cada sección.
 */
export function StudyOrderStudySearch({ sections, selectedIds, onAdd, onReveal, disabled, autoFocus, className }: StudyOrderStudySearchProps) {
    const t = useTranslations('StudyOrdersPage.studySearch');
    const [query, setQuery] = React.useState('');
    const [isOpen, setIsOpen] = React.useState(false);

    const inputRef = React.useRef<HTMLInputElement>(null);
    React.useEffect(() => {
        if (autoFocus) inputRef.current?.focus();
    }, [autoFocus]);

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
        if (!selectedIds.has(service.id)) onAdd(service);
        setQuery('');
        onReveal(service);
    };

    return (
        <div
            className={className}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setIsOpen(false); }}
        >
            {/* El filtro es propio (por palabras y sin acentos), no el difuso de cmdk. */}
            <Command shouldFilter={false} label={t('label')} className="relative h-auto overflow-visible bg-transparent">
                <div className="rounded-md border focus-within:ring-2 focus-within:ring-ring [&_[cmdk-input-wrapper]]:border-b-0">
                    <CommandInput
                        ref={inputRef}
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
        </div>
    );
}
