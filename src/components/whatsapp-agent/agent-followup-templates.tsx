'use client';

import { AlertTriangle, Info } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';

import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { API_ROUTES } from '@/constants/routes';
import { cn } from '@/lib/utils';
import api from '@/services/api';

/**
 * Seguimiento del agente fuera de la ventana de 24 h de WhatsApp.
 *
 * system_configurations.whatsapp_followup_templates = {"registered": id | null, "unregistered": id | null}
 * (ids de communication_templates). Lo lee la rama del seguimiento de "Whats App": si el paciente escribió
 * hace menos de 24 h se manda el texto libre de siempre; si pasaron más, la plantilla. Sin la clave el
 * flujo topa la espera en 23 h y nunca manda plantillas (lo de antes).
 *
 * Los chequeos de abajo son los mismos que hace el flujo antes de enviar ("Prepare Followup Template").
 */
export const FOLLOWUP_TEMPLATES_KEY = 'whatsapp_followup_templates';

/** Desde esta espera el texto libre ya no se puede mandar: la plantilla es obligatoria. */
export const FOLLOWUP_TEMPLATE_REQUIRED_FROM_HOURS = 24;

/** Datos que el flujo sabe completar en una plantilla del seguimiento (tipo "Seguimiento del agente"). */
export const FOLLOWUP_TEMPLATE_FIELD_KEYS = [
    'patient.first_name',
    'patient.name',
    'clinic.name',
    'followup.topic',
    'followup.last_contact_date',
] as const;

/** Las plantillas de tipo paciente usan un subconjunto de esos datos: también sirven. */
const FOLLOWUP_ENTITY_TYPES = ['whatsapp_followup', 'patient'];

export interface FollowupTemplatesValue {
    /** Para números de pacientes registrados. */
    registered: string | null;
    /** Para números sin registrar; null = la de registrados si no usa datos del paciente. */
    unregistered: string | null;
}

export const EMPTY_FOLLOWUP_TEMPLATES: FollowupTemplatesValue = { registered: null, unregistered: null };

/** Por qué una plantilla no se puede usar para el seguimiento. */
export type FollowupTemplateProblem = 'entity' | 'buttons' | 'header' | 'mismatch' | 'unmapped';

export interface FollowupTemplateOption {
    id: string;
    name: string;
    code: string;
    language: string;
    /** entity_type: las de cita, factura u orden se listan deshabilitadas (el seguimiento no tiene esos datos). */
    entityType: string;
    /** variables_schema: variable de la plantilla → dato. */
    schema: Record<string, string>;
    usesPatient: boolean;
    /** Estado en WhatsApp (YCloud); null si no se pudo consultar. */
    status: string | null;
    bodyText: string;
    problem: FollowupTemplateProblem | null;
}

export function parseFollowupTemplates(raw: string | undefined): FollowupTemplatesValue {
    if (!raw) return EMPTY_FOLLOWUP_TEMPLATES;
    try {
        const parsed = JSON.parse(raw);
        const id = (v: unknown) => (v === null || v === undefined || v === '' ? null : String(v));
        return { registered: id(parsed?.registered), unregistered: id(parsed?.unregistered) };
    } catch {
        return EMPTY_FOLLOWUP_TEMPLATES;
    }
}

export function serializeFollowupTemplates(value: FollowupTemplatesValue): string {
    const id = (v: string | null) => (v ? Number(v) : null);
    return JSON.stringify({ registered: id(value.registered), unregistered: id(value.unregistered) });
}

const PLACEHOLDER_RE = /\{\{\s*([^{}]+?)\s*\}\}/g;

function placeholdersOf(text: string): string[] {
    return [...new Set([...text.matchAll(PLACEHOLDER_RE)].map((m) => m[1].trim()))];
}

function componentOf(tpl: Record<string, unknown> | undefined, type: string): Record<string, unknown> | undefined {
    const components = Array.isArray(tpl?.components) ? (tpl.components as Array<Record<string, unknown>>) : [];
    return components.find((c) => String(c?.type ?? '').toUpperCase() === type);
}

/** Mismo criterio que el flujo: botones de respuesta rápida, encabezado con archivo o variables y variables que no coinciden. */
function problemOf(entityType: string, schema: Record<string, string>, provider: Record<string, unknown> | undefined): FollowupTemplateProblem | null {
    if (!FOLLOWUP_ENTITY_TYPES.includes(entityType)) return 'entity';
    const allowed = FOLLOWUP_TEMPLATE_FIELD_KEYS as readonly string[];
    if (Object.values(schema).some((field) => !allowed.includes(field))) return 'unmapped';
    if (!provider) return null;
    const buttons = componentOf(provider, 'BUTTONS');
    const buttonList = Array.isArray(buttons?.buttons) ? (buttons.buttons as Array<Record<string, unknown>>) : [];
    if (buttonList.some((b) => String(b?.type ?? '').toUpperCase() === 'QUICK_REPLY')) return 'buttons';
    const header = componentOf(provider, 'HEADER');
    if (header) {
        const format = String(header.format ?? 'TEXT').toUpperCase();
        if (format !== 'TEXT' || placeholdersOf(String(header.text ?? '')).length > 0) return 'header';
    }
    const body = placeholdersOf(String(componentOf(provider, 'BODY')?.text ?? ''));
    const keys = Object.keys(schema);
    if (body.length !== keys.length || body.some((name) => !keys.includes(name))) return 'mismatch';
    return null;
}

function rowsOf(data: unknown): Array<Record<string, unknown>> {
    const list = Array.isArray(data) ? data : ((data as Record<string, unknown>)?.data ?? (data as Record<string, unknown>)?.templates ?? []);
    return Array.isArray(list) ? (list as Array<Record<string, unknown>>).filter((r) => r && Object.keys(r).length > 0) : [];
}

/**
 * Plantillas de WhatsApp activas que el seguimiento puede completar, con su estado en WhatsApp.
 * null si no se pudieron cargar (la pantalla sigue andando: solo se exige elegir una con 24 h o más).
 */
export async function getFollowupTemplateCatalog(signal?: AbortSignal): Promise<FollowupTemplateOption[] | null> {
    let templates: Array<Record<string, unknown>>;
    try {
        templates = rowsOf(await api.get(
            API_ROUTES.SYSTEM.COMMUNICATION_TEMPLATES,
            { search: '', page: '1', limit: '1000', is_active: 'true', type: 'whatsapp' },
            undefined,
            { signal },
        ));
    } catch (error) {
        if (signal?.aborted) throw error;
        return null;
    }
    // Sin YCloud igual se puede elegir; el flujo vuelve a comprobar todo antes de enviar.
    let provider: Array<Record<string, unknown>> | null = null;
    try {
        provider = rowsOf(await api.get(API_ROUTES.WHATSAPP_TEMPLATES, undefined, undefined, { signal }));
    } catch (error) {
        if (signal?.aborted) throw error;
    }
    return templates
        .filter((tpl) => tpl.id != null
            && String(tpl.type ?? '').toUpperCase() === 'WHATSAPP'
            && tpl.is_active !== false)
        .map((tpl) => {
            const code = String(tpl.code ?? '');
            const language = String(tpl.provider_language ?? '') || 'es';
            const rawSchema = tpl.variables_schema && typeof tpl.variables_schema === 'object' ? (tpl.variables_schema as Record<string, unknown>) : {};
            const schema = Object.fromEntries(Object.entries(rawSchema).map(([k, v]) => [k, String(v ?? '')]));
            const matches = provider?.filter((p) => p.name === code) ?? [];
            const live = matches.find((p) => p.language === language) ?? matches[0];
            const entityType = String(tpl.entity_type ?? '');
            return {
                id: String(tpl.id),
                name: String(tpl.name ?? code),
                code,
                language,
                entityType,
                schema,
                usesPatient: Object.values(schema).some((field) => field.startsWith('patient.')),
                status: provider ? (live ? String(live.status ?? '') : 'NOT_FOUND') : null,
                bodyText: String(componentOf(live, 'BODY')?.text ?? ''),
                problem: problemOf(entityType, schema, provider ? live : undefined),
            };
        })
        // Primero las que se pueden elegir.
        .sort((a, b) => Number(a.problem === 'entity') - Number(b.problem === 'entity') || a.name.localeCompare(b.name));
}

export type FollowupTemplateError = 'required' | 'unavailable' | 'unusable';

/** Errores que bloquean el guardado. Lo demás (no aprobada todavía, números sin registrar) solo se avisa. */
export function validateFollowupTemplates(
    enabled: boolean,
    hours: string,
    value: FollowupTemplatesValue,
    catalog: FollowupTemplateOption[] | null,
): Partial<Record<keyof FollowupTemplatesValue, FollowupTemplateError>> {
    const errors: Partial<Record<keyof FollowupTemplatesValue, FollowupTemplateError>> = {};
    if (!enabled) return errors;
    if (!value.registered && Number(hours) >= FOLLOWUP_TEMPLATE_REQUIRED_FROM_HOURS) errors.registered = 'required';
    if (!catalog) return errors;
    for (const field of ['registered', 'unregistered'] as const) {
        const id = value[field];
        if (!id) continue;
        const option = catalog.find((o) => o.id === id);
        if (!option) errors[field] = 'unavailable';
        else if (option.problem || (field === 'unregistered' && option.usesPatient)) errors[field] = 'unusable';
    }
    return errors;
}

const NONE = '__none__';

interface AgentFollowupTemplatesFieldProps {
    value: FollowupTemplatesValue;
    onChange: (value: FollowupTemplatesValue) => void;
    hours: string;
    catalog: FollowupTemplateOption[] | null;
    errors: Partial<Record<keyof FollowupTemplatesValue, FollowupTemplateError>>;
    canUpdate: boolean;
}

export function AgentFollowupTemplatesField({ value, onChange, hours, catalog, errors, canUpdate }: AgentFollowupTemplatesFieldProps) {
    const t = useTranslations('WhatsAppAgentConfigPage.followupTemplates');
    const required = Number(hours) >= FOLLOWUP_TEMPLATE_REQUIRED_FROM_HOURS;
    const options = catalog ?? [];
    const registered = options.find((o) => o.id === value.registered) ?? null;
    const unregistered = options.find((o) => o.id === value.unregistered) ?? null;

    // Lo que recibe un número sin registrar: la suya, o la de registrados si no usa datos del paciente.
    const unregisteredEffective = unregistered ?? (registered && !registered.usesPatient ? registered : null);

    const sample: Record<string, string> = {
        'patient.first_name': t('sample.firstName'),
        'patient.name': t('sample.name'),
        'clinic.name': t('sample.clinic'),
        'followup.topic': t('sample.topic'),
        'followup.last_contact_date': t('sample.date'),
    };
    const preview = (option: FollowupTemplateOption) =>
        option.bodyText.replace(PLACEHOLDER_RE, (match, name: string) => sample[option.schema[name.trim()]] ?? match);

    const optionLabel = (option: FollowupTemplateOption) => `${option.name} · ${option.code}`;
    const ENTITY_LABELS = ['appointment', 'invoice', 'lab_order'];
    const problemText = (option: FollowupTemplateOption) => {
        if (!option.problem) return null;
        if (option.problem === 'entity') return t(`problems.entity.${ENTITY_LABELS.includes(option.entityType) ? option.entityType : 'other'}`);
        return t(`problems.${option.problem}`);
    };

    const selectFor = (field: keyof FollowupTemplatesValue, list: FollowupTemplateOption[], helpId: string, selected: FollowupTemplateOption | null) => {
        const id = `followup-template-${field}`;
        const error = errors[field];
        // Una guardada que ya no está (inactiva o borrada) se sigue mostrando para poder cambiarla.
        const missing = value[field] && !selected;
        return (
            <div className="space-y-2" data-help-id={helpId}>
                <Label htmlFor={id}>{t(`${field}.label`)}</Label>
                <Select
                    value={value[field] ?? NONE}
                    // Radix puede emitir '' al cambiar las opciones: no borra lo elegido.
                    onValueChange={(next) => next && onChange({ ...value, [field]: next === NONE ? null : next })}
                    disabled={!canUpdate}
                >
                    <SelectTrigger id={id} className="sm:max-w-md" aria-invalid={!!error}>
                        <SelectValue placeholder={t('placeholder')} />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={NONE}>{t(`${field}.none`)}</SelectItem>
                        {missing && <SelectItem value={value[field]!}>{t('unknownTemplate', { id: value[field]! })}</SelectItem>}
                        {list.map((option) => {
                            const problem = problemText(option) ?? (field === 'unregistered' && option.usesPatient ? t('problems.usesPatient') : null);
                            return (
                                <SelectItem key={option.id} value={option.id} disabled={!!problem && option.id !== value[field]}>
                                    {optionLabel(option)}
                                    {problem && <span className="ml-1 text-xs text-muted-foreground">({problem})</span>}
                                </SelectItem>
                            );
                        })}
                    </SelectContent>
                </Select>
                <p className={cn('text-sm', error ? 'text-destructive' : 'text-muted-foreground')}>
                    {error ? t(`errors.${error}`) : t(`${field}.help${field === 'registered' && required ? 'Required' : ''}`)}
                </p>
                {selected && (
                    <div className="space-y-1.5 rounded-md border bg-muted/30 p-3">
                        {selected.bodyText ? (
                            <>
                                <p className="text-xs font-medium text-muted-foreground">{t('preview')}</p>
                                <p className="whitespace-pre-wrap text-sm">{preview(selected)}</p>
                            </>
                        ) : (
                            <p className="text-xs text-muted-foreground">{t('noPreview')}</p>
                        )}
                        {selected.status && selected.status !== 'APPROVED' && (
                            <p className="flex items-start gap-1.5 text-xs text-amber-600 dark:text-amber-500">
                                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                <span>{selected.status === 'NOT_FOUND' ? t('notFoundInWhatsApp') : t('notApproved', { status: selected.status })}</span>
                            </p>
                        )}
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="space-y-4 rounded-lg border p-4" data-help-id="system.whatsapp-agent.section.followup-templates">
            <div className="space-y-0.5">
                <Label>{t('title')}</Label>
                <p className="text-sm text-muted-foreground">{t('description')}</p>
            </div>
            {catalog && !options.some((o) => !o.problem) && (
                <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{t('noTemplates')}</span>
                </p>
            )}
            {!catalog && <p className="text-sm text-amber-600 dark:text-amber-500">{t('catalogError')}</p>}
            {selectFor('registered', options, 'system.whatsapp-agent.field.followup-template', registered)}
            {selectFor('unregistered', options, 'system.whatsapp-agent.field.followup-template-unregistered', unregistered)}
            {registered && !unregisteredEffective && (
                <p className="flex items-start gap-1.5 text-sm text-amber-600 dark:text-amber-500">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{t('unregisteredNotSent')}</span>
                </p>
            )}
        </div>
    );
}
