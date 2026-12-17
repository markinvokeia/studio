'use client';

import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

import { ReviewFlag } from './review-flag';
import { REVIEW_FIELD_CLASSES, reviewFieldClass, reviewLevelOf } from './review-level';
import { optionTargetKey, type ReviewTargets } from './review-targets';
import { ToothGridPicker } from './tooth-grid-picker';

import { cn } from '@/lib/utils';
import type { StudyOrderCatalogService, StudyOrderOption, StudyOrderSection as Section } from '@/lib/types';

/**
 * Una sección del formulario de orden — el equivalente a cada banda de color de
 * la orden impresa ("RADIOGRAFÍAS INTRABUCALES", "TOMOGRAFÍA CONE BEAM"...).
 *
 * Renderiza, en este orden:
 *   1. el odontograma de la sección, si la tiene;
 *   2. los servicios como checkboxes, con sus modificadores indentados debajo
 *      — igual que en el papel, donde las sub-opciones cuelgan del ítem padre;
 *   3. los modificadores de alcance sección (la indicación clínica del Cone Beam).
 *
 * Todo lo que muestra viene de la base (`study_order_options` + `service_catalog`):
 * agregar una opción al formulario es una fila sembrada, no un release del front.
 */

export interface StudyOrderSectionProps {
    section: Section;
    /** Modificadores atados a un servicio de esta sección. */
    serviceModifiers: StudyOrderOption[];
    /** Modificadores de alcance sección. */
    sectionModifiers: StudyOrderOption[];
    /** Odontograma de la sección, si la sección lo tiene. */
    regionGroup?: StudyOrderOption;
    /** Campos de texto libre que pertenecen a esta sección. */
    textOptions?: StudyOrderOption[];
    /** Valores de esos campos, indexados por `code`. */
    textValues?: Record<string, string>;
    onTextChange?: (code: string, value: string) => void;

    selectedServiceIds: string[];
    onToggleService: (service: StudyOrderCatalogService) => void;

    /** `{ [serviceId]: { [groupCode]: string[] } }` */
    itemModifiers: Record<string, Record<string, string[]>>;
    onToggleItemModifier: (serviceId: string, groupCode: string, code: string) => void;

    /** `{ [groupCode]: string[] }` para esta sección. */
    sectionModifierValues: Record<string, string[]>;
    onToggleSectionModifier: (groupCode: string, code: string) => void;

    teeth: string[];
    onTeethChange: (teeth: string[]) => void;

    /** Notas por línea, indexadas por `serviceId`. */
    itemNotes: Record<string, string>;
    onItemNoteChange: (serviceId: string, note: string) => void;

    disabled?: boolean;
    /** Se está dictando la orden: el micrófono de cada campo se oculta, el navegador escucha uno solo. */
    isDictating?: boolean;
    defaultOpen?: boolean;
    /** Oculta la cabecera colapsable: dentro del asistente cada sección ocupa
     *  su propio paso y el título ya está en la barra de pasos. */
    hideHeader?: boolean;
    /**
     * Puntos que el agente de WhatsApp no tuvo claros: se marcan sobre el estudio, la opción, el
     * campo o el odontograma donde están, para revisarlos ahí mismo contra el original.
     */
    reviewTargets?: ReviewTargets | null;
}

/** Columnas según el ancho de la sección, no de la pantalla: al lado pueden estar las fotos o el chatter. */
const COLUMNS = '[@container_(min-width:36rem)]:grid-cols-2 [@container_(min-width:60rem)]:grid-cols-3';
/** Opciones en columnas parejas, tantas como entren. */
const OPTION_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,11rem),1fr))] gap-x-4 gap-y-2';

/** Agrupa por `group_code`; las opciones sueltas caen en el grupo `''`. */
function groupBy(options: StudyOrderOption[]): Array<[string, StudyOrderOption[]]> {
    const map = new Map<string, StudyOrderOption[]>();
    for (const option of options) {
        const key = option.group_code ?? '';
        const bucket = map.get(key);
        if (bucket) bucket.push(option);
        else map.set(key, [option]);
    }
    return Array.from(map.entries());
}

export function StudyOrderSection({
    section,
    serviceModifiers,
    sectionModifiers,
    regionGroup,
    textOptions = [],
    textValues = {},
    onTextChange,
    selectedServiceIds,
    onToggleService,
    itemModifiers,
    onToggleItemModifier,
    sectionModifierValues,
    onToggleSectionModifier,
    teeth,
    onTeethChange,
    itemNotes,
    onItemNoteChange,
    isDictating,
    disabled = false,
    defaultOpen = false,
    hideHeader = false,
    reviewTargets = null,
}: StudyOrderSectionProps) {
    const t = useTranslations('StudyOrdersPage.section');
    const selected = React.useMemo(() => new Set(selectedServiceIds), [selectedServiceIds]);
    const selectedCount = React.useMemo(
        () => section.services.filter((s) => selected.has(s.id)).length,
        [section.services, selected],
    );

    // La sección arranca abierta si ya tiene algo elegido: al reabrir un
    // borrador el doctor ve de una lo que había pedido.
    const [isOpen, setIsOpen] = React.useState(defaultOpen || selectedCount > 0);
    const expanded = hideHeader || isOpen;
    /** Piezas leídas con duda en la carga asistida (o en WhatsApp): el odontograma queda recuadrado. */
    const teethFlagClass = reviewFieldClass(reviewTargets?.teeth.get(section.code));

    const modifiersByService = React.useMemo(() => {
        const map = new Map<string, StudyOrderOption[]>();
        for (const option of serviceModifiers) {
            if (!option.service_id) continue;
            const bucket = map.get(option.service_id);
            if (bucket) bucket.push(option);
            else map.set(option.service_id, [option]);
        }
        return map;
    }, [serviceModifiers]);

    return (
        <div className={cn('[container-type:inline-size]', !hideHeader && 'rounded-lg border bg-card')} data-testid={`section-${section.code}`}>
            {!hideHeader && <button
                type="button"
                onClick={() => setIsOpen((v) => !v)}
                aria-expanded={isOpen}
                className="flex w-full items-center gap-3 rounded-t-lg px-4 py-3 text-left transition-colors hover:bg-accent/50"
            >
                <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: section.color || 'hsl(var(--muted-foreground))' }}
                    aria-hidden="true"
                />
                <span className="flex-1 text-sm font-semibold">{section.name}</span>
                {selectedCount > 0 && (
                    <Badge variant="secondary" className="tabular-nums">{selectedCount}</Badge>
                )}
                <ChevronDown
                    className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', isOpen && 'rotate-180')}
                    aria-hidden="true"
                />
            </button>}

            {expanded && (
                <div className={cn('space-y-6', hideHeader ? '' : 'border-t px-4 py-4')}>
                    {regionGroup && (
                        <div id={`teeth-${section.code}`} className={cn('space-y-2', teethFlagClass && cn('rounded-lg border p-3', teethFlagClass))}>
                            <Label className="flex items-center gap-1.5 text-sm font-medium">
                                {regionGroup.label}
                                <ReviewFlag items={reviewTargets?.teeth.get(section.code)} />
                            </Label>
                            <ToothGridPicker
                                value={teeth}
                                onChange={onTeethChange}
                                disabled={disabled}
                                testIdPrefix={`tooth-${section.code.toLowerCase()}`}
                            />
                        </div>
                    )}

                    <div className={cn('grid gap-3', COLUMNS)}>
                        {section.services.map((service) => {
                            const isChecked = selected.has(service.id);
                            const mods = modifiersByService.get(service.id) ?? [];
                            const flagged = reviewTargets?.services.get(service.id);
                            const flaggedLevel = reviewLevelOf(flagged);
                            return (
                                <div
                                    key={service.id}
                                    data-voice-target
                                    className={cn(
                                        'min-w-0 rounded-lg border p-4 transition-colors',
                                        isChecked ? 'border-primary/40 bg-primary/5' : 'border-transparent',
                                        flaggedLevel && REVIEW_FIELD_CLASSES[flaggedLevel],
                                    )}
                                >
                                    <div className="flex items-start gap-3">
                                        <Checkbox
                                            id={`svc-${service.id}`}
                                            checked={isChecked}
                                            disabled={disabled}
                                            onCheckedChange={() => onToggleService(service)}
                                            className="mt-0.5"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-start gap-1.5">
                                                <Label
                                                    htmlFor={`svc-${service.id}`}
                                                    className="cursor-pointer text-[15px] font-medium leading-snug"
                                                >
                                                    {service.name}
                                                </Label>
                                                <ReviewFlag items={flagged} className="mt-0.5" />
                                            </div>
                                            {service.duration_minutes ? (
                                                <p className="mt-1 text-sm text-muted-foreground">
                                                    {t('minutes', { count: service.duration_minutes })}
                                                </p>
                                            ) : null}
                                        </div>
                                    </div>

                                    {isChecked && mods.length > 0 && (
                                        <div className="ml-7 mt-3 space-y-2.5">
                                            {groupBy(mods).map(([groupCode, options]) => (
                                                <div key={groupCode || 'none'} className={OPTION_GRID}>
                                                    {options.map((option) => (
                                                        <div key={option.id} className="flex min-w-0 items-center gap-2">
                                                            <Checkbox
                                                                id={`mod-${service.id}-${option.code}`}
                                                                checked={(itemModifiers[service.id]?.[groupCode] ?? []).includes(option.code)}
                                                                disabled={disabled}
                                                                onCheckedChange={() =>
                                                                    onToggleItemModifier(service.id, groupCode, option.code)
                                                                }
                                                            />
                                                            <Label
                                                                htmlFor={`mod-${service.id}-${option.code}`}
                                                                className="cursor-pointer text-sm font-normal text-muted-foreground"
                                                            >
                                                                {option.label}
                                                            </Label>
                                                            <ReviewFlag items={reviewTargets?.options.get(optionTargetKey(section.code, option.code))} />
                                                        </div>
                                                    ))}
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {isChecked && (
                                        <div className="ml-7 mt-3">
                                            <Input
                                                value={itemNotes[service.id] ?? ''}
                                                onChange={(e) => onItemNoteChange(service.id, e.target.value)}
                                                disabled={disabled}
                                                placeholder={t('itemNote')}
                                                aria-label={`${t('itemNote')}: ${service.name}`}
                                                className="h-10 text-sm"
                                            />
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {textOptions.length > 0 && (
                        <div className={cn('grid items-start gap-3 border-t pt-4', COLUMNS)}>
                            {textOptions.map((option) => (
                                <div key={option.id} className="space-y-1.5">
                                    <Label htmlFor={`text-${option.code}`} className="flex items-center gap-1.5 text-sm font-medium">
                                        {option.label}
                                        <ReviewFlag items={reviewTargets?.texts.get(option.code)} />
                                    </Label>
                                    {option.input_type === 'textarea' ? (
                                        <Textarea
                                            id={`text-${option.code}`}
                                            rows={2}
                                            disabled={disabled}
                                            disableSpeechInput={isDictating}
                                            className={reviewFieldClass(reviewTargets?.texts.get(option.code))}
                                            value={textValues[option.code] ?? ''}
                                            onChange={(e) => onTextChange?.(option.code, e.target.value)}
                                        />
                                    ) : (
                                        <Input
                                            id={`text-${option.code}`}
                                            type={option.input_type === 'date' ? 'date' : 'text'}
                                            disabled={disabled}
                                            className={cn('h-10 text-sm', reviewFieldClass(reviewTargets?.texts.get(option.code)))}
                                            value={textValues[option.code] ?? ''}
                                            onChange={(e) => onTextChange?.(option.code, e.target.value)}
                                        />
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    {sectionModifiers.length > 0 && (
                        <div className="space-y-3 border-t pt-4">
                            {groupBy(sectionModifiers).map(([groupCode, options]) => (
                                <div key={groupCode || 'none'} className={OPTION_GRID}>
                                    {options.map((option) => (
                                        <div key={option.id} className="flex min-w-0 items-center gap-2">
                                            <Checkbox
                                                id={`secmod-${section.code}-${option.code}`}
                                                checked={(sectionModifierValues[groupCode] ?? []).includes(option.code)}
                                                disabled={disabled}
                                                onCheckedChange={() => onToggleSectionModifier(groupCode, option.code)}
                                            />
                                            <Label
                                                htmlFor={`secmod-${section.code}-${option.code}`}
                                                className="cursor-pointer text-sm font-normal text-muted-foreground"
                                            >
                                                {option.label}
                                            </Label>
                                            <ReviewFlag items={reviewTargets?.options.get(optionTargetKey(section.code, option.code))} />
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default StudyOrderSection;
