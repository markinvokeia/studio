'use client';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { AgentExtraSections, type AgentCalendarOption } from '@/components/whatsapp-agent/agent-extra-sections';
import {
    type AgentExtraField,
    type AgentExtraSettings,
    changedExtraFields,
    EXTRA_DESCRIPTORS,
    parseExtraSettings,
    serializeExtra,
    validateExtraSettings,
} from '@/components/whatsapp-agent/agent-extra-settings';
import { SYSTEM_PERMISSIONS } from '@/constants/permissions';
import { API_ROUTES } from '@/constants/routes';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useDataLoader } from '@/hooks/use-data-loader';
import { useToast } from '@/hooks/use-toast';
import { usePermissions } from '@/hooks/usePermissions';
import { SystemConfiguration } from '@/lib/types';
import api, { isTimeoutError, REQUEST_TIMEOUT_MS } from '@/services/api';
import { AlertTriangle, BotMessageSquare, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import * as z from 'zod';

const AGENT_ENABLED_KEY = 'whatsapp_agent_enabled';
const BUSINESS_HOURS_KEY = 'whatsapp_agent_business_hours';
// Lo leen list_services y Find Service (vacían el precio) y Build Agent Context (regla del prompt) en el flujo "Whats App".
const HIDE_PRICES_KEY = 'whatsapp_agent_hide_prices';
/** Mismo tope que aplica el flujo al texto antes de pasárselo al agente. */
const PRICE_REPLY_MAX_LENGTH = 500;
// Modo de cada función del agente general. Lo leen Build Agent Context (reglas del prompt) y los
// webhooks agent-tools/* del flujo "Whats App" (rechazan la llamada si el modo no es 'agent').
const FEATURES_KEY = 'whatsapp_agent_features';
// Órdenes de estudio por WhatsApp (agente de órdenes). El flujo además exige el esquema de la migración 123.
const ORDERS_ENABLED_KEY = 'whatsapp_orders_enabled';
const OFF_REPLY_MAX_LENGTH = 500;

const FEATURE_MODES = ['agent', 'human', 'off'] as const;
/** agent = la hace el agente · human = deriva a una persona (handoff) · off = responde un texto y no deriva. */
type AgentFeatureMode = (typeof FEATURE_MODES)[number];
const FEATURE_KEYS = ['booking', 'reschedule', 'cancel', 'register_patients', 'account_status'] as const;
type AgentFeatureKey = (typeof FEATURE_KEYS)[number];

interface AgentFeatures {
    modes: Record<AgentFeatureKey, AgentFeatureMode>;
    /** Respuesta para las funciones en 'off'; vacía = la que trae el flujo. */
    offReply: string;
}

const DEFAULT_FEATURES: AgentFeatures = {
    modes: { booking: 'agent', reschedule: 'agent', cancel: 'agent', register_patients: 'agent', account_status: 'agent' },
    offReply: '',
};

const featuresSchema = z.object({
    modes: z.object({
        booking: z.enum(FEATURE_MODES),
        reschedule: z.enum(FEATURE_MODES),
        cancel: z.enum(FEATURE_MODES),
        register_patients: z.enum(FEATURE_MODES),
        account_status: z.enum(FEATURE_MODES),
    }),
    offReply: z.string().max(OFF_REPLY_MAX_LENGTH),
});

const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
type DayKey = (typeof DAY_KEYS)[number];
const WEEKDAYS: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
const WEEKEND: DayKey[] = ['sat', 'sun'];

const TIMEZONES = ['America/Montevideo', 'America/Argentina/Buenos_Aires', 'America/Sao_Paulo', 'America/New_York', 'Europe/Madrid'];

type TimeRange = [string, string];
interface Rule {
    days: DayKey[];
    ranges: TimeRange[];
}
interface BusinessHours {
    enabled: boolean;
    timezone: string;
    rules: Rule[];
    off_hours_reply?: string;
}

interface PriceSettings {
    /** true = el agente no informa precios del catálogo (sí el saldo y las facturas del paciente). */
    enabled: boolean;
    /** Respuesta base cuando preguntan un precio; vacía = la que trae el flujo. */
    reply: string;
}

const DEFAULT_PRICE_SETTINGS: PriceSettings = { enabled: false, reply: '' };

const priceSettingsSchema = z.object({
    enabled: z.boolean(),
    reply: z.string().max(PRICE_REPLY_MAX_LENGTH),
});

const DEFAULT_BUSINESS_HOURS: BusinessHours = {
    enabled: true,
    timezone: 'America/Montevideo',
    rules: [
        { days: ['mon', 'tue', 'wed', 'thu', 'fri'], ranges: [['00:00', '09:00'], ['20:00', '24:00']] },
        { days: ['sat'], ranges: [['00:00', '09:00'], ['14:00', '24:00']] },
        { days: ['sun'], ranges: [['00:00', '24:00']] },
    ],
    off_hours_reply: '',
};

// 00:00, 00:30, ... 23:30, plus 24:00 (fin del día) for range ends.
const TIME_OPTIONS: string[] = [
    ...Array.from({ length: 48 }, (_, i) => {
        const h = String(Math.floor(i / 2)).padStart(2, '0');
        const m = i % 2 === 0 ? '00' : '30';
        return `${h}:${m}`;
    }),
    '24:00',
];

function toMinutes(hhmm: string): number {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;
const timeRangeSchema = z
    .tuple([z.string().regex(HHMM), z.string().regex(HHMM)])
    .refine(([from, to]) => toMinutes(from) < toMinutes(to), { message: 'range' });
const ruleSchema = z.object({
    days: z.array(z.enum(DAY_KEYS)).min(1, { message: 'days' }),
    ranges: z.array(timeRangeSchema).min(1, { message: 'ranges' }),
});
const businessHoursSchema = z.object({
    enabled: z.boolean(),
    timezone: z.string().min(1),
    rules: z.array(ruleSchema),
    off_hours_reply: z.string().optional(),
});

function isTimeRange(v: unknown): v is TimeRange {
    return Array.isArray(v) && v.length === 2 && typeof v[0] === 'string' && typeof v[1] === 'string';
}

function normalizeRules(raw: unknown): Rule[] {
    if (!Array.isArray(raw)) return [];
    return raw
        .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object')
        .map((r) => ({
            days: Array.isArray(r.days)
                ? (r.days.filter((d): d is DayKey => (DAY_KEYS as readonly string[]).includes(d as string)))
                : [],
            ranges: Array.isArray(r.ranges) ? r.ranges.filter(isTimeRange).map((x) => [x[0], x[1]] as TimeRange) : [],
        }));
}

// Backwards compat: convierte el formato viejo { schedule: { mon..sun: [...] } } a reglas,
// agrupando los días que comparten exactamente los mismos rangos.
function rulesFromSchedule(schedule: unknown): Rule[] {
    if (!schedule || typeof schedule !== 'object') return [];
    const byRanges = new Map<string, Rule>();
    for (const day of DAY_KEYS) {
        const raw = (schedule as Record<string, unknown>)[day];
        if (!Array.isArray(raw)) continue;
        const ranges = raw.filter(isTimeRange).map((x) => [x[0], x[1]] as TimeRange);
        if (ranges.length === 0) continue;
        const key = JSON.stringify(ranges);
        const existing = byRanges.get(key);
        if (existing) existing.days.push(day);
        else byRanges.set(key, { days: [day], ranges });
    }
    return [...byRanges.values()];
}

// Throws on failure: without the stored records' ids, saving would create duplicate config keys.
async function getConfigs(signal?: AbortSignal): Promise<SystemConfiguration[]> {
    const data = await api.get(API_ROUTES.SYSTEM.CONFIGS, undefined, undefined, { signal });
    const list = Array.isArray(data) ? data : (data?.configs || data?.data || data?.result || []);
    return list as SystemConfiguration[];
}

// El calendario de prueba se elige de esta lista. Si no se puede cargar (p. ej. sin permiso), la
// pantalla sigue andando y muestra el calendario guardado por su id.
async function getCalendarOptions(signal?: AbortSignal): Promise<AgentCalendarOption[]> {
    try {
        const data = await api.get(API_ROUTES.CALENDARS, undefined, undefined, { signal });
        const list = Array.isArray(data) ? data : (data?.calendars || data?.data || data?.result || []);
        return (list as Array<Record<string, unknown>>)
            .filter((c) => c?.id != null && c.is_active !== false)
            .map((c) => ({
                id: String(c.id),
                name: String(c.name ?? c.id),
                sedeName: typeof c.sede_name === 'string' && c.sede_name ? c.sede_name : undefined,
            }));
    } catch (error) {
        if (signal?.aborted) throw error;
        return [];
    }
}

type AgentConfigIds = {
    agentEnabled?: string;
    businessHours?: string;
    hidePrices?: string;
    features?: string;
    ordersEnabled?: string;
    extra: Partial<Record<AgentExtraField, string>>;
};

function extractIds(configs: SystemConfiguration[]): AgentConfigIds {
    const idOf = (key: string) => {
        const cfg = configs.find((c) => c.key === key);
        return cfg ? String(cfg.id) : undefined;
    };
    return {
        agentEnabled: idOf(AGENT_ENABLED_KEY),
        businessHours: idOf(BUSINESS_HOURS_KEY),
        hidePrices: idOf(HIDE_PRICES_KEY),
        features: idOf(FEATURES_KEY),
        ordersEnabled: idOf(ORDERS_ENABLED_KEY),
        extra: parseExtraSettings(configs).ids,
    };
}

// Igual que el flujo: sin la clave, o con una función ausente o con un modo desconocido, la hace el agente.
function parseFeatures(raw: string | undefined): AgentFeatures {
    if (!raw) return DEFAULT_FEATURES;
    try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return DEFAULT_FEATURES;
        const modes = { ...DEFAULT_FEATURES.modes };
        for (const key of FEATURE_KEYS) {
            const mode = parsed[key];
            if ((FEATURE_MODES as readonly string[]).includes(mode)) modes[key] = mode as AgentFeatureMode;
        }
        return { modes, offReply: typeof parsed.off_reply === 'string' ? parsed.off_reply : '' };
    } catch {
        return DEFAULT_FEATURES;
    }
}

// Igual que Postgres (el flujo lee la clave con ::boolean): 'true', 't', 'yes', 'on', '1'… cuentan como encendido.
const PG_TRUE_VALUES = ['true', 't', 'yes', 'y', 'on', '1'];
function parsePgBoolean(raw: string | undefined): boolean {
    return !!raw && PG_TRUE_VALUES.includes(raw.trim().toLowerCase());
}

// Igual que el flujo: sin la clave o con un valor ilegible, los precios se muestran.
function parsePriceSettings(raw: string | undefined): PriceSettings {
    if (!raw) return DEFAULT_PRICE_SETTINGS;
    try {
        const parsed = JSON.parse(raw);
        return {
            enabled: parsed?.enabled === true,
            reply: typeof parsed?.reply === 'string' ? parsed.reply : '',
        };
    } catch {
        return DEFAULT_PRICE_SETTINGS;
    }
}

function parseAgentConfig(configs: SystemConfiguration[]) {
    const agentCfg = configs.find((c) => c.key === AGENT_ENABLED_KEY);
    const hoursCfg = configs.find((c) => c.key === BUSINESS_HOURS_KEY);
    let businessHours: BusinessHours = DEFAULT_BUSINESS_HOURS;
    if (hoursCfg?.value) {
        try {
            const parsed = JSON.parse(hoursCfg.value);
            const rules = Array.isArray(parsed?.rules) ? normalizeRules(parsed.rules) : rulesFromSchedule(parsed?.schedule);
            businessHours = {
                enabled: parsed?.enabled !== false,
                timezone: typeof parsed?.timezone === 'string' && parsed.timezone ? parsed.timezone : 'America/Montevideo',
                rules: rules.length > 0 ? rules : DEFAULT_BUSINESS_HOURS.rules,
                off_hours_reply: typeof parsed?.off_hours_reply === 'string' ? parsed.off_hours_reply : '',
            };
        } catch {
            businessHours = DEFAULT_BUSINESS_HOURS;
        }
    }
    return {
        ids: extractIds(configs),
        agentEnabled: agentCfg ? agentCfg.value !== 'false' : true,
        businessHours,
        prices: parsePriceSettings(configs.find((c) => c.key === HIDE_PRICES_KEY)?.value),
        features: parseFeatures(configs.find((c) => c.key === FEATURES_KEY)?.value),
        // Igual que el flujo: sin la clave, las órdenes por WhatsApp están apagadas.
        ordersEnabled: parsePgBoolean(configs.find((c) => c.key === ORDERS_ENABLED_KEY)?.value),
        ...(({ settings, landingAvailable }) => ({ extra: settings, landingAvailable }))(parseExtraSettings(configs)),
    };
}

/** A save that failed after some of its upserts were already applied. */
class PartialSaveError extends Error {}

async function upsertConfig(payload: {
    id?: string;
    key: string;
    value: string;
    description?: string;
    data_type: SystemConfiguration['data_type'];
    is_public: boolean;
}) {
    const response = await api.post(API_ROUTES.SYSTEM.CONFIGS_UPSERT, payload, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
    if (Array.isArray(response) && response[0]?.code >= 400) {
        throw new Error(response[0]?.message || 'Failed to save configuration');
    }
    return response;
}

export default function WhatsAppAgentConfigPage() {
    const t = useTranslations('WhatsAppAgentConfigPage');
    const tCommon = useTranslations('Common');
    const { toast } = useToast();
    const { hasPermission } = usePermissions();
    const canUpdate = hasPermission(SYSTEM_PERMISSIONS.WHATSAPP_AGENT_CONFIG_UPDATE);

    const [agentEnabled, setAgentEnabled] = React.useState(true);
    const [businessHours, setBusinessHours] = React.useState<BusinessHours>(DEFAULT_BUSINESS_HOURS);
    const [prices, setPrices] = React.useState<PriceSettings>(DEFAULT_PRICE_SETTINGS);
    const [features, setFeatures] = React.useState<AgentFeatures>(DEFAULT_FEATURES);
    const [ordersEnabled, setOrdersEnabled] = React.useState(false);
    const [extra, setExtra] = React.useState<AgentExtraSettings>(() => parseExtraSettings([]).settings);
    // Se muestran los errores de los campos recién después del primer intento de guardar.
    const [showExtraErrors, setShowExtraErrors] = React.useState(false);
    const idsRef = React.useRef<AgentConfigIds>({ extra: {} });
    // Valor guardado de whatsapp_orders_enabled: la clave se escribe solo si el switch cambió.
    const loadedOrdersEnabledRef = React.useRef(false);
    // Valores guardados de las demás claves: se escriben solo las que cambiaron.
    const loadedExtraRef = React.useRef<AgentExtraSettings>(parseExtraSettings([]).settings);

    const {
        data: loaded,
        isLoading,
        isRefreshing,
        error: loadError,
        reload: loadData,
    } = useDataLoader(
        async (signal) => {
            const [configs, calendars] = await Promise.all([getConfigs(signal), getCalendarOptions(signal)]);
            return { ...parseAgentConfig(configs), calendars };
        },
        {
            ids: { extra: {} } as AgentConfigIds,
            agentEnabled: true,
            businessHours: DEFAULT_BUSINESS_HOURS,
            prices: DEFAULT_PRICE_SETTINGS,
            features: DEFAULT_FEATURES,
            ordersEnabled: false,
            extra: parseExtraSettings([]).settings,
            landingAvailable: false,
            calendars: [] as AgentCalendarOption[],
        }
    );

    React.useEffect(() => {
        idsRef.current = loaded.ids;
        setAgentEnabled(loaded.agentEnabled);
        setBusinessHours(loaded.businessHours);
        setPrices(loaded.prices);
        setFeatures(loaded.features);
        setOrdersEnabled(loaded.ordersEnabled);
        loadedOrdersEnabledRef.current = loaded.ordersEnabled;
        loadedExtraRef.current = loaded.extra;
        setExtra(loaded.extra);
        setShowExtraErrors(false);
    }, [loaded]);

    const patchExtra = React.useCallback((patch: Partial<AgentExtraSettings>) => setExtra((prev) => ({ ...prev, ...patch })), []);
    const extraErrors = validateExtraSettings(extra, { ordersEnabled });

    const setFeatureMode = (key: AgentFeatureKey, mode: AgentFeatureMode) => {
        setFeatures((prev) => ({ ...prev, modes: { ...prev.modes, [key]: mode } }));
    };
    const anyFeatureOff = FEATURE_KEYS.some((key) => features.modes[key] === 'off');
    // Un número que no es paciente no puede usar lo que hace el agente si no puede registrarlo.
    const unregisteredCantBook = features.modes.booking === 'agent' && features.modes.register_patients !== 'agent';

    /** Best-effort: after a failed/partial save, learn the ids of any record just created so a retry updates it. */
    const refreshIds = async () => {
        try {
            idsRef.current = extractIds(await getConfigs());
        } catch {
            // Keep the known ids; the error the user sees is the save error.
        }
    };

    const mutateRule = (ruleIndex: number, fn: (rule: Rule) => Rule) => {
        setBusinessHours((prev) => ({
            ...prev,
            rules: prev.rules.map((r, i) => (i === ruleIndex ? fn(r) : r)),
        }));
    };

    const toggleDay = (ruleIndex: number, day: DayKey) => {
        mutateRule(ruleIndex, (rule) => ({
            ...rule,
            days: rule.days.includes(day) ? rule.days.filter((d) => d !== day) : [...rule.days, day],
        }));
    };

    const applyPreset = (ruleIndex: number, preset: 'weekdays' | 'weekend' | 'all') => {
        const days = preset === 'weekdays' ? [...WEEKDAYS] : preset === 'weekend' ? [...WEEKEND] : [...DAY_KEYS];
        mutateRule(ruleIndex, (rule) => ({ ...rule, days }));
    };

    const updateRange = (ruleIndex: number, rangeIndex: number, position: 0 | 1, value: string) => {
        mutateRule(ruleIndex, (rule) => ({
            ...rule,
            ranges: rule.ranges.map((r, i) => {
                if (i !== rangeIndex) return r;
                const next = [...r] as TimeRange;
                next[position] = value;
                return next;
            }),
        }));
    };

    const addRange = (ruleIndex: number) => {
        mutateRule(ruleIndex, (rule) => ({ ...rule, ranges: [...rule.ranges, ['09:00', '18:00'] as TimeRange] }));
    };

    const removeRange = (ruleIndex: number, rangeIndex: number) => {
        mutateRule(ruleIndex, (rule) => ({ ...rule, ranges: rule.ranges.filter((_, i) => i !== rangeIndex) }));
    };

    const addRule = () => {
        setBusinessHours((prev) => ({ ...prev, rules: [...prev.rules, { days: [], ranges: [['09:00', '18:00']] }] }));
    };

    const removeRule = (ruleIndex: number) => {
        setBusinessHours((prev) => ({ ...prev, rules: prev.rules.filter((_, i) => i !== ruleIndex) }));
    };

    // All upserts run under one lock; if a later one fails, the message says part was already saved.
    const save = useAsyncAction(
        async (values: { agentEnabled: boolean; hours: BusinessHours; prices: PriceSettings; features: AgentFeatures; ordersEnabled: boolean; extra: AgentExtraSettings }) => {
            if (Object.keys(validateExtraSettings(values.extra, { ordersEnabled: values.ordersEnabled })).length > 0) {
                setShowExtraErrors(true);
                toast({ variant: 'destructive', title: t('toast.errorTitle'), description: t('toast.extraValidationError') });
                return false;
            }
            const parsed = businessHoursSchema.safeParse(values.hours);
            const parsedPrices = priceSettingsSchema.safeParse({ ...values.prices, reply: values.prices.reply.trim() });
            const parsedFeatures = featuresSchema.safeParse({ ...values.features, offReply: values.features.offReply.trim() });
            if (!parsed.success || !parsedPrices.success || !parsedFeatures.success) {
                toast({ variant: 'destructive', title: t('toast.errorTitle'), description: t('toast.validationError') });
                return false;
            }
            await upsertConfig({
                id: idsRef.current.agentEnabled,
                key: AGENT_ENABLED_KEY,
                value: values.agentEnabled ? 'true' : 'false',
                data_type: 'boolean',
                description: 'Habilita el agente conversacional de WhatsApp.',
                is_public: false,
            });
            try {
                await upsertConfig({
                    id: idsRef.current.businessHours,
                    key: BUSINESS_HOURS_KEY,
                    value: JSON.stringify(parsed.data),
                    data_type: 'json',
                    description: 'Ventana horaria en la que el agente de WhatsApp responde consultas.',
                    is_public: false,
                });
                await upsertConfig({
                    id: idsRef.current.hidePrices,
                    key: HIDE_PRICES_KEY,
                    value: JSON.stringify(parsedPrices.data),
                    data_type: 'json',
                    description: 'Oculta los precios de los servicios en el agente de WhatsApp (enabled) y respuesta base cuando los preguntan (reply).',
                    is_public: false,
                });
                await upsertConfig({
                    id: idsRef.current.features,
                    key: FEATURES_KEY,
                    value: JSON.stringify({ ...parsedFeatures.data.modes, off_reply: parsedFeatures.data.offReply }),
                    data_type: 'json',
                    description: 'Quién hace cada función del agente de WhatsApp: agent (el agente), human (deriva a una persona) u off (responde off_reply).',
                    is_public: false,
                });
                if (values.ordersEnabled !== loadedOrdersEnabledRef.current) await upsertConfig({
                    id: idsRef.current.ordersEnabled,
                    key: ORDERS_ENABLED_KEY,
                    value: values.ordersEnabled ? 'true' : 'false',
                    data_type: 'boolean',
                    description: 'Habilita las órdenes de estudio por WhatsApp (agente de órdenes).',
                    is_public: false,
                });
                // Solo las claves que cambiaron: sin la clave el flujo usa su valor por defecto,
                // que es el que muestra la pantalla.
                for (const field of changedExtraFields(values.extra, loadedExtraRef.current)) {
                    const descriptor = EXTRA_DESCRIPTORS[field];
                    await upsertConfig({
                        id: idsRef.current.extra[field],
                        key: descriptor.key,
                        value: serializeExtra(field, values.extra),
                        data_type: descriptor.dataType,
                        description: descriptor.description,
                        is_public: false,
                    });
                }
            } catch {
                // La primera clave ya quedó guardada: también un timeout deja el guardado a medias.
                throw new PartialSaveError(t('toast.partialSaveError'));
            }
            return true;
        },
        {
            onSuccess: async (saved) => {
                if (!saved) return;
                toast({ title: t('toast.successTitle'), description: t('toast.saveSuccess') });
                await loadData();
            },
            onError: (error) => {
                refreshIds();
                toast({
                    variant: 'destructive',
                    title: t('toast.errorTitle'),
                    description: error instanceof PartialSaveError
                        ? error.message
                        : isTimeoutError(error) ? tCommon('timeoutError') : t('toast.saveError'),
                });
            },
            showErrorToast: false,
        }
    );

    if (isLoading) {
        return (
            <div className="flex-1 flex flex-col min-h-0 items-center justify-center">
                <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    // Showing the defaults after a failed load would let a save overwrite the real configuration.
    if (loadError) {
        return (
            <div className="flex-1 p-1">
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>{t('toast.loadError')}</AlertTitle>
                    <AlertDescription className="flex flex-wrap items-center gap-3">
                        <span>{loadError}</span>
                        <Button size="sm" variant="outline" onClick={() => loadData()} loading={isRefreshing}>
                            {tCommon('retry')}
                        </Button>
                    </AlertDescription>
                </Alert>
            </div>
        );
    }

    return (
        <fieldset disabled={save.isPending} className="flex-1 min-w-0 overflow-y-auto space-y-6 p-1">
            <Card className="shadow-sm border-0">
                <CardHeader className="p-4">
                    <div className="flex items-start gap-3">
                        <div className="header-icon-circle mt-0.5">
                            <BotMessageSquare className="h-5 w-5" />
                        </div>
                        <div className="flex flex-col text-left">
                            <CardTitle className="text-lg">{t('title')}</CardTitle>
                            <CardDescription className="text-xs">{t('description')}</CardDescription>
                        </div>
                    </div>
                </CardHeader>
            </Card>

            <Card data-help-id="system.whatsapp-agent.section.agent">
                <CardHeader>
                    <CardTitle>{t('agent.title')}</CardTitle>
                    <CardDescription>{t('agent.description')}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex items-center justify-between rounded-lg border p-4" data-help-id="system.whatsapp-agent.field.agent-enabled">
                        <div className="space-y-0.5">
                            <Label htmlFor="agent-enabled">{t('agent.enable')}</Label>
                            <p className="text-sm text-muted-foreground">{t('agent.enableDescription')}</p>
                        </div>
                        <Switch id="agent-enabled" checked={agentEnabled} onCheckedChange={setAgentEnabled} disabled={!canUpdate} />
                    </div>

                    {/* Sub-opciones: solo tienen efecto con el agente encendido. Apagarlo no borra lo elegido. */}
                    {agentEnabled && (
                        <div className="ml-4 space-y-4 border-l-2 pl-4" data-help-id="system.whatsapp-agent.section.prices">
                            <div className="flex items-center justify-between rounded-lg border p-4" data-help-id="system.whatsapp-agent.field.hide-prices">
                                <div className="space-y-0.5">
                                    <Label htmlFor="hide-prices">{t('prices.enable')}</Label>
                                    <p className="text-sm text-muted-foreground">{t('prices.enableDescription')}</p>
                                </div>
                                <Switch
                                    id="hide-prices"
                                    checked={prices.enabled}
                                    onCheckedChange={(checked) => setPrices((prev) => ({ ...prev, enabled: checked }))}
                                    disabled={!canUpdate}
                                />
                            </div>

                            {prices.enabled && (
                                <div className="space-y-2" data-help-id="system.whatsapp-agent.field.price-reply">
                                    <Label htmlFor="price-reply">{t('prices.reply')}</Label>
                                    <Textarea
                                        id="price-reply"
                                        value={prices.reply}
                                        onChange={(e) => setPrices((prev) => ({ ...prev, reply: e.target.value }))}
                                        placeholder={t('prices.replyPlaceholder')}
                                        maxLength={PRICE_REPLY_MAX_LENGTH}
                                        rows={3}
                                        disabled={!canUpdate}
                                    />
                                    <p className="text-sm text-muted-foreground">{t('prices.replyHelp')}</p>
                                </div>
                            )}

                            <div className="space-y-3 rounded-lg border p-4" data-help-id="system.whatsapp-agent.section.features">
                                <div className="space-y-0.5">
                                    <Label>{t('features.title')}</Label>
                                    <p className="text-sm text-muted-foreground">{t('features.description')}</p>
                                </div>
                                {FEATURE_KEYS.map((key) => (
                                    <div
                                        key={key}
                                        className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                                        data-help-id={`system.whatsapp-agent.field.feature-${key.replace('_', '-')}`}
                                    >
                                        <div className="space-y-0.5">
                                            <Label htmlFor={`feature-${key}`}>{t(`features.items.${key}.label`)}</Label>
                                            <p className="text-sm text-muted-foreground">{t(`features.items.${key}.description`)}</p>
                                        </div>
                                        <Select
                                            value={features.modes[key]}
                                            onValueChange={(value) => setFeatureMode(key, value as AgentFeatureMode)}
                                            disabled={!canUpdate}
                                        >
                                            <SelectTrigger id={`feature-${key}`} className="sm:w-64 shrink-0"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                {FEATURE_MODES.map((mode) => (
                                                    <SelectItem key={mode} value={mode}>{t(`features.modes.${mode}`)}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                ))}
                                <p className="text-sm text-muted-foreground">{t('features.modesHelp')}</p>
                                {unregisteredCantBook && (
                                    <p className="text-sm text-amber-600 dark:text-amber-500">
                                        {t(features.modes.register_patients === 'human' ? 'features.unregisteredHuman' : 'features.unregisteredOff')}
                                    </p>
                                )}
                                {anyFeatureOff && (
                                    <div className="space-y-2" data-help-id="system.whatsapp-agent.field.off-reply">
                                        <Label htmlFor="off-reply">{t('features.offReply')}</Label>
                                        <Textarea
                                            id="off-reply"
                                            value={features.offReply}
                                            onChange={(e) => setFeatures((prev) => ({ ...prev, offReply: e.target.value }))}
                                            placeholder={t('features.offReplyPlaceholder')}
                                            maxLength={OFF_REPLY_MAX_LENGTH}
                                            rows={3}
                                            disabled={!canUpdate}
                                        />
                                        <p className="text-sm text-muted-foreground">{t('features.offReplyHelp')}</p>
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center justify-between rounded-lg border p-4" data-help-id="system.whatsapp-agent.field.orders-enabled">
                                <div className="space-y-0.5">
                                    <Label htmlFor="orders-enabled">{t('orders.enable')}</Label>
                                    <p className="text-sm text-muted-foreground">{t('orders.enableDescription')}</p>
                                </div>
                                <Switch id="orders-enabled" checked={ordersEnabled} onCheckedChange={setOrdersEnabled} disabled={!canUpdate} />
                            </div>

                            <div className="flex items-center justify-between rounded-lg border p-4" data-help-id="system.whatsapp-agent.field.audio-transcription">
                                <div className="space-y-0.5">
                                    <Label htmlFor="audio-transcription">{t('audio.enable')}</Label>
                                    <p className="text-sm text-muted-foreground">{t('audio.enableDescription')}</p>
                                </div>
                                <Switch
                                    id="audio-transcription"
                                    checked={extra.audioTranscription}
                                    onCheckedChange={(checked) => patchExtra({ audioTranscription: checked })}
                                    disabled={!canUpdate}
                                />
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            <Card data-help-id="system.whatsapp-agent.section.hours">
                <CardHeader>
                    <CardTitle>{t('hours.title')}</CardTitle>
                    <CardDescription>{t('hours.description')}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="flex items-center justify-between rounded-lg border p-4" data-help-id="system.whatsapp-agent.field.hours-enabled">
                        <div className="space-y-0.5">
                            <Label htmlFor="hours-enabled">{t('hours.enable')}</Label>
                            <p className="text-sm text-muted-foreground">{t('hours.enableDescription')}</p>
                        </div>
                        <Switch
                            id="hours-enabled"
                            checked={businessHours.enabled}
                            onCheckedChange={(checked) => setBusinessHours((prev) => ({ ...prev, enabled: checked }))}
                            disabled={!canUpdate}
                        />
                    </div>

                    {businessHours.enabled && (
                        <>
                            <div className="space-y-2 max-w-xs">
                                <Label>{t('hours.timezone')}</Label>
                                <Select
                                    value={businessHours.timezone}
                                    onValueChange={(value) => setBusinessHours((prev) => ({ ...prev, timezone: value }))}
                                    disabled={!canUpdate}
                                >
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        {TIMEZONES.map((tz) => (
                                            <SelectItem key={tz} value={tz}>{tz}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <p className="text-sm text-muted-foreground">{t('hours.rulesHelp')}</p>

                            <div className="space-y-4">
                                {businessHours.rules.map((rule, ruleIndex) => (
                                    <div key={ruleIndex} className="rounded-lg border p-4 space-y-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {DAY_KEYS.map((day) => (
                                                    <Button
                                                        key={day}
                                                        type="button"
                                                        size="sm"
                                                        variant={rule.days.includes(day) ? 'default' : 'outline'}
                                                        className="h-7 px-2.5"
                                                        onClick={() => toggleDay(ruleIndex, day)}
                                                        disabled={!canUpdate}
                                                    >
                                                        {t(`days.${day}`)}
                                                    </Button>
                                                ))}
                                            </div>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => removeRule(ruleIndex)}
                                                disabled={!canUpdate}
                                                aria-label={t('hours.removeRule')}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>

                                        <div className="flex flex-wrap gap-1.5">
                                            <button
                                                type="button"
                                                className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground disabled:opacity-50"
                                                onClick={() => applyPreset(ruleIndex, 'weekdays')}
                                                disabled={!canUpdate}
                                            >
                                                {t('hours.preset.weekdays')}
                                            </button>
                                            <span className="text-xs text-muted-foreground">·</span>
                                            <button
                                                type="button"
                                                className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground disabled:opacity-50"
                                                onClick={() => applyPreset(ruleIndex, 'weekend')}
                                                disabled={!canUpdate}
                                            >
                                                {t('hours.preset.weekend')}
                                            </button>
                                            <span className="text-xs text-muted-foreground">·</span>
                                            <button
                                                type="button"
                                                className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground disabled:opacity-50"
                                                onClick={() => applyPreset(ruleIndex, 'all')}
                                                disabled={!canUpdate}
                                            >
                                                {t('hours.preset.all')}
                                            </button>
                                        </div>

                                        {rule.days.length === 0 && (
                                            <p className="text-sm text-destructive">{t('hours.noDays')}</p>
                                        )}

                                        <div className="space-y-2">
                                            {rule.ranges.map((range, rangeIndex) => (
                                                <div key={rangeIndex} className="flex items-center gap-2">
                                                    <Select value={range[0]} onValueChange={(v) => updateRange(ruleIndex, rangeIndex, 0, v)} disabled={!canUpdate}>
                                                        <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                                                        <SelectContent>
                                                            {TIME_OPTIONS.filter((o) => o !== '24:00').map((o) => (
                                                                <SelectItem key={o} value={o}>{o}</SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                    <span className="text-muted-foreground">–</span>
                                                    <Select value={range[1]} onValueChange={(v) => updateRange(ruleIndex, rangeIndex, 1, v)} disabled={!canUpdate}>
                                                        <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                                                        <SelectContent>
                                                            {TIME_OPTIONS.filter((o) => o !== '00:00').map((o) => (
                                                                <SelectItem key={o} value={o}>{o}</SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => removeRange(ruleIndex, rangeIndex)}
                                                        disabled={!canUpdate || rule.ranges.length <= 1}
                                                        aria-label={t('hours.removeRange')}
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            ))}
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => addRange(ruleIndex)}
                                                disabled={!canUpdate}
                                            >
                                                <Plus className="h-4 w-4 mr-1" />
                                                {t('hours.addRange')}
                                            </Button>
                                        </div>
                                    </div>
                                ))}

                                <Button type="button" variant="outline" onClick={addRule} disabled={!canUpdate}>
                                    <Plus className="h-4 w-4 mr-1" />
                                    {t('hours.addRule')}
                                </Button>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="off-hours-reply">{t('hours.offHoursReply')}</Label>
                                <Textarea
                                    id="off-hours-reply"
                                    value={businessHours.off_hours_reply ?? ''}
                                    onChange={(e) => setBusinessHours((prev) => ({ ...prev, off_hours_reply: e.target.value }))}
                                    placeholder={t('hours.offHoursReplyPlaceholder')}
                                    rows={3}
                                    disabled={!canUpdate}
                                />
                                <p className="text-sm text-muted-foreground">{t('hours.offHoursReplyHelp')}</p>
                            </div>
                        </>
                    )}
                </CardContent>
            </Card>

            <AgentExtraSections
                settings={extra}
                onChange={patchExtra}
                errors={showExtraErrors ? extraErrors : {}}
                canUpdate={canUpdate}
                calendars={loaded.calendars}
                landingAvailable={loaded.landingAvailable}
                ordersEnabled={ordersEnabled}
            />

            <div className="flex justify-end">
                {canUpdate && (
                    <Button data-help-id="system.whatsapp-agent.btn.save" onClick={() => save.run({ agentEnabled, hours: businessHours, prices, features, ordersEnabled, extra })} loading={save.isPending}>
                        {t('saveChanges')}
                    </Button>
                )}
            </div>
        </fieldset>
    );
}
