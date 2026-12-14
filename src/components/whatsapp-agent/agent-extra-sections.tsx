'use client';

import * as React from 'react';
import { ChevronDown, Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PhoneInput } from '@/components/ui/phone-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

import { formatPhoneNumber } from '@/lib/phone-text';
import { cn } from '@/lib/utils';

import {
    type AgentExtraField,
    type AgentExtraSettings,
    type ExtraErrorCode,
    NUMBER_RANGES,
    type NumberField,
    normalizeWhitelistPhone,
} from './agent-extra-settings';

export interface AgentCalendarOption {
    id: string;
    name: string;
    sedeName?: string;
}

interface AgentExtraSectionsProps {
    settings: AgentExtraSettings;
    onChange: (patch: Partial<AgentExtraSettings>) => void;
    errors: Partial<Record<AgentExtraField, ExtraErrorCode>>;
    canUpdate: boolean;
    calendars: AgentCalendarOption[];
    landingAvailable: boolean;
    /** Plantillas del seguimiento (estado y guardado de la página): van debajo de las horas. */
    followupTemplates?: React.ReactNode;
}

const DEFAULT_COLOR = '#8B5CF6';

/**
 * Secciones de la configuración del agente de WhatsApp que no son el interruptor, las funciones
 * ni el horario: modo de prueba, derivación a una persona, seguimiento, citas y plantillas y
 * ajustes avanzados. El estado y el guardado son de la página.
 */
export function AgentExtraSections({
    settings,
    onChange,
    errors,
    canUpdate,
    calendars,
    landingAvailable,
    followupTemplates,
}: AgentExtraSectionsProps) {
    const t = useTranslations('WhatsAppAgentConfigPage');
    const [newPhone, setNewPhone] = React.useState('');
    const [phoneError, setPhoneError] = React.useState<'invalid' | 'duplicate' | null>(null);
    const [advancedOpen, setAdvancedOpen] = React.useState(false);

    // Abre "Avanzado" si hay un error adentro, para que se vea al guardar.
    const advancedHasError = !!(errors.debounceSeconds || errors.lockTimeoutSeconds);
    React.useEffect(() => {
        if (advancedHasError) setAdvancedOpen(true);
    }, [advancedHasError]);

    const addPhone = () => {
        const normalized = normalizeWhitelistPhone(newPhone);
        if (!normalized) {
            setPhoneError('invalid');
            return;
        }
        if (settings.testWhitelist.some((p) => '+' + p.replace(/\D/g, '') === normalized)) {
            setPhoneError('duplicate');
            return;
        }
        onChange({ testWhitelist: [...settings.testWhitelist, normalized] });
        setNewPhone('');
        setPhoneError(null);
    };

    const removePhone = (phone: string) => {
        onChange({ testWhitelist: settings.testWhitelist.filter((p) => p !== phone) });
    };

    // Un calendario guardado que ya no está en la lista (inactivo o sin permiso para verlo) se sigue mostrando.
    const calendarOptions = React.useMemo(() => {
        const list = [...calendars];
        if (settings.testCalendarId && !list.some((c) => c.id === settings.testCalendarId)) {
            list.unshift({ id: settings.testCalendarId, name: t('testMode.unknownCalendar', { id: settings.testCalendarId }) });
        }
        return list;
    }, [calendars, settings.testCalendarId, t]);

    const numberField = (field: NumberField, unit: 'minutes' | 'hours' | 'seconds', helpId: string) => {
        const { min, max } = NUMBER_RANGES[field];
        const id = `agent-${field}`;
        return (
            <div className="space-y-2" data-help-id={helpId}>
                <Label htmlFor={id}>{t(`fields.${field}.label`)}</Label>
                <div className="flex items-center gap-2">
                    <Input
                        id={id}
                        type="number"
                        inputMode="numeric"
                        min={min}
                        max={Number.isFinite(max) ? max : undefined}
                        step={1}
                        className="w-28"
                        value={settings[field]}
                        onChange={(e) => onChange({ [field]: e.target.value } as Partial<AgentExtraSettings>)}
                        disabled={!canUpdate}
                        aria-invalid={!!errors[field]}
                    />
                    <span className="text-sm text-muted-foreground">{t(`units.${unit}`)}</span>
                </div>
                <p className={cn('text-sm', errors[field] ? 'text-destructive' : 'text-muted-foreground')}>
                    {errors[field]
                        ? Number.isFinite(max) ? t('errors.range', { min, max }) : t('errors.min', { min })
                        : t(`fields.${field}.help`)}
                </p>
            </div>
        );
    };

    return (
        <>
            <Card data-help-id="system.whatsapp-agent.section.test-mode">
                <CardHeader>
                    <CardTitle>{t('testMode.title')}</CardTitle>
                    <CardDescription>{t('testMode.description')}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex items-center justify-between rounded-lg border p-4" data-help-id="system.whatsapp-agent.field.test-mode">
                        <div className="space-y-0.5">
                            <Label htmlFor="test-mode">{t('testMode.enable')}</Label>
                            <p className="text-sm text-muted-foreground">{t('testMode.enableDescription')}</p>
                        </div>
                        <Switch
                            id="test-mode"
                            checked={settings.testMode}
                            onCheckedChange={(checked) => onChange({ testMode: checked })}
                            disabled={!canUpdate}
                        />
                    </div>

                    {settings.testMode && (
                        <div className="ml-4 space-y-4 border-l-2 pl-4">
                            <div className="space-y-2" data-help-id="system.whatsapp-agent.field.test-whitelist">
                                <Label htmlFor="test-whitelist-phone">{t('testMode.whitelist')}</Label>
                                {settings.testWhitelist.length > 0 ? (
                                    <ul className="flex flex-wrap gap-2">
                                        {settings.testWhitelist.map((phone) => (
                                            <li key={phone} className="flex items-center gap-1 rounded-full border bg-muted/50 py-0.5 pl-3 pr-1 text-sm">
                                                <span>{formatPhoneNumber(phone) || phone}</span>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-6 w-6"
                                                    onClick={() => removePhone(phone)}
                                                    disabled={!canUpdate}
                                                    aria-label={t('testMode.removePhone', { phone })}
                                                >
                                                    <X className="h-3.5 w-3.5" />
                                                </Button>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="text-sm text-amber-600 dark:text-amber-500">{t('testMode.whitelistEmpty')}</p>
                                )}
                                {canUpdate && (
                                    <div className="flex flex-wrap items-start gap-2">
                                        <PhoneInput
                                            id="test-whitelist-phone"
                                            className="w-64"
                                            value={newPhone}
                                            onChange={(value) => {
                                                setNewPhone(value);
                                                setPhoneError(null);
                                            }}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    addPhone();
                                                }
                                            }}
                                        />
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={addPhone}
                                            disabled={!newPhone.trim()}
                                            data-help-id="system.whatsapp-agent.btn.add-test-phone"
                                        >
                                            <Plus className="h-4 w-4 mr-1" />
                                            {t('testMode.addPhone')}
                                        </Button>
                                    </div>
                                )}
                                <p className={cn('text-sm', phoneError ? 'text-destructive' : 'text-muted-foreground')}>
                                    {phoneError ? t(`testMode.phoneError.${phoneError}`) : t('testMode.whitelistHelp')}
                                </p>
                            </div>

                            <div className="space-y-2 max-w-md" data-help-id="system.whatsapp-agent.field.test-calendar">
                                <Label htmlFor="test-calendar">{t('testMode.calendar')}</Label>
                                <Select
                                    value={settings.testCalendarId || undefined}
                                    // Radix puede emitir '' al cambiar las opciones: no borra lo elegido.
                                    onValueChange={(value) => value && onChange({ testCalendarId: value })}
                                    disabled={!canUpdate}
                                >
                                    <SelectTrigger id="test-calendar" aria-invalid={!!errors.testCalendarId}>
                                        <SelectValue placeholder={t('testMode.calendarPlaceholder')} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {calendarOptions.map((calendar) => (
                                            <SelectItem key={calendar.id} value={calendar.id}>
                                                {calendar.sedeName ? `${calendar.name} · ${calendar.sedeName}` : calendar.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <p className={cn('text-sm', errors.testCalendarId ? 'text-destructive' : 'text-muted-foreground')}>
                                    {errors.testCalendarId ? t('errors.calendarRequired') : t('testMode.calendarHelp')}
                                </p>
                            </div>

                            {landingAvailable && (
                                <div className="flex items-center justify-between rounded-lg border p-4" data-help-id="system.whatsapp-agent.field.landing">
                                    <div className="space-y-0.5">
                                        <Label htmlFor="landing-enabled">{t('testMode.landing')}</Label>
                                        <p className="text-sm text-muted-foreground">{t('testMode.landingDescription')}</p>
                                    </div>
                                    <Switch
                                        id="landing-enabled"
                                        checked={settings.landingEnabled}
                                        onCheckedChange={(checked) => onChange({ landingEnabled: checked })}
                                        disabled={!canUpdate}
                                    />
                                </div>
                            )}
                        </div>
                    )}
                </CardContent>
            </Card>

            <Card data-help-id="system.whatsapp-agent.section.handoff">
                <CardHeader>
                    <CardTitle>{t('handoff.title')}</CardTitle>
                    <CardDescription>{t('handoff.description')}</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-6 sm:grid-cols-2">
                    {numberField('handoffMinutes', 'minutes', 'system.whatsapp-agent.field.handoff-minutes')}
                    {numberField('takeoverMinutes', 'minutes', 'system.whatsapp-agent.field.takeover-minutes')}
                    <p className="text-sm text-muted-foreground sm:col-span-2">{t('handoff.note')}</p>
                </CardContent>
            </Card>

            <Card data-help-id="system.whatsapp-agent.section.followup">
                <CardHeader>
                    <CardTitle>{t('followup.title')}</CardTitle>
                    <CardDescription>{t('followup.description')}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex items-center justify-between rounded-lg border p-4" data-help-id="system.whatsapp-agent.field.followup-enabled">
                        <div className="space-y-0.5">
                            <Label htmlFor="followup-enabled">{t('followup.enable')}</Label>
                            <p className="text-sm text-muted-foreground">{t('followup.enableDescription')}</p>
                        </div>
                        <Switch
                            id="followup-enabled"
                            checked={settings.followupEnabled}
                            onCheckedChange={(checked) => onChange({ followupEnabled: checked })}
                            disabled={!canUpdate}
                        />
                    </div>
                    {settings.followupEnabled && (
                        <div className="ml-4 space-y-4 border-l-2 pl-4">
                            {numberField('followupHours', 'hours', 'system.whatsapp-agent.field.followup-hours')}
                            {followupTemplates}
                        </div>
                    )}
                </CardContent>
            </Card>

            <Card data-help-id="system.whatsapp-agent.section.messages">
                <CardHeader>
                    <CardTitle>{t('messages.title')}</CardTitle>
                    <CardDescription>{t('messages.description')}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2" data-help-id="system.whatsapp-agent.field.appointment-color">
                        <Label htmlFor="appointment-color">{t('messages.appointmentColor')}</Label>
                        <div className="flex flex-wrap items-center gap-2">
                            {settings.appointmentColor ? (
                                <>
                                    <input
                                        id="appointment-color"
                                        type="color"
                                        className="h-9 w-14 cursor-pointer rounded-md border bg-transparent p-1 disabled:cursor-not-allowed"
                                        value={settings.appointmentColor}
                                        onChange={(e) => onChange({ appointmentColor: e.target.value })}
                                        disabled={!canUpdate}
                                    />
                                    <span className="text-sm font-mono text-muted-foreground">{settings.appointmentColor.toUpperCase()}</span>
                                    {canUpdate && (
                                        <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ appointmentColor: '' })}>
                                            {t('messages.useCalendarColor')}
                                        </Button>
                                    )}
                                </>
                            ) : (
                                <>
                                    <span className="text-sm text-muted-foreground">{t('messages.calendarColor')}</span>
                                    {canUpdate && (
                                        <Button
                                            id="appointment-color"
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => onChange({ appointmentColor: DEFAULT_COLOR })}
                                        >
                                            {t('messages.pickColor')}
                                        </Button>
                                    )}
                                </>
                            )}
                        </div>
                        <p className="text-sm text-muted-foreground">{t('messages.appointmentColorHelp')}</p>
                    </div>

                    <div className="flex items-center justify-between rounded-lg border p-4" data-help-id="system.whatsapp-agent.field.templates-enabled">
                        <div className="space-y-0.5">
                            <Label htmlFor="templates-enabled">{t('messages.templates')}</Label>
                            <p className="text-sm text-muted-foreground">{t('messages.templatesDescription')}</p>
                        </div>
                        <Switch
                            id="templates-enabled"
                            checked={settings.templatesEnabled}
                            onCheckedChange={(checked) => onChange({ templatesEnabled: checked })}
                            disabled={!canUpdate}
                        />
                    </div>
                </CardContent>
            </Card>

            <Card data-help-id="system.whatsapp-agent.section.advanced">
                <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
                    <CardHeader>
                        <CollapsibleTrigger asChild>
                            <button
                                type="button"
                                className="flex w-full items-start justify-between gap-3 text-left"
                                data-help-id="system.whatsapp-agent.btn.advanced"
                            >
                                <div className="space-y-1.5">
                                    <CardTitle>{t('advanced.title')}</CardTitle>
                                    <CardDescription>{t('advanced.description')}</CardDescription>
                                </div>
                                <ChevronDown className={cn('mt-1 h-4 w-4 shrink-0 transition-transform', advancedOpen && 'rotate-180')} />
                            </button>
                        </CollapsibleTrigger>
                    </CardHeader>
                    <CollapsibleContent>
                        <CardContent className="grid gap-6 sm:grid-cols-2">
                            {numberField('debounceSeconds', 'seconds', 'system.whatsapp-agent.field.debounce-seconds')}
                            {numberField('lockTimeoutSeconds', 'seconds', 'system.whatsapp-agent.field.lock-timeout-seconds')}
                        </CardContent>
                    </CollapsibleContent>
                </Collapsible>
            </Card>
        </>
    );
}
