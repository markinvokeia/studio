'use client';

import { AlertTriangle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ServiceSelector } from '@/components/ui/service-selector';

/**
 * system_configurations.whatsapp_agent_booking_service = {"service_id": id | null}.
 * Lo leen Find Service / Find Service (Create Appointment) en "Whats App" y Get Booking Service en
 * "WhatsApp Agent Core". Sin la clave o con service_id nulo, el agente agenda con el servicio llamado
 * "Consulta general" (lo que hacía antes de que esto fuera configurable).
 */
export const BOOKING_SERVICE_KEY = 'whatsapp_agent_booking_service';
/** Nombre del servicio que usa el flujo cuando no se eligió ninguno. */
export const DEFAULT_BOOKING_SERVICE_NAME = 'Consulta general';

export interface BookingServiceOption {
    id: string;
    name: string;
}

/** Valor guardado → id elegido (null = el predeterminado). Un valor ilegible cuenta como el predeterminado, igual que en el flujo. */
export function parseBookingService(raw: string | undefined): string | null {
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw);
        const id = parsed?.service_id;
        return id === null || id === undefined || id === '' ? null : String(id);
    } catch {
        return null;
    }
}

export function serializeBookingService(serviceId: string | null): string {
    return JSON.stringify({ service_id: serviceId });
}

/** Problema que impide agendar con lo elegido, si el catálogo se pudo cargar. */
export function bookingServiceProblem(serviceId: string | null, catalog: BookingServiceOption[] | null): 'inactive' | 'no-default' | null {
    if (!catalog) return null;
    if (serviceId) return catalog.some((s) => s.id === serviceId) ? null : 'inactive';
    const hasDefault = catalog.some((s) => s.name.trim().toLowerCase() === DEFAULT_BOOKING_SERVICE_NAME.toLowerCase());
    return hasDefault ? null : 'no-default';
}

interface AgentBookingServiceFieldProps {
    value: string | null;
    onChange: (serviceId: string | null) => void;
    /** Servicios activos de la clínica; null si no se pudieron cargar (no se muestran avisos). */
    catalog: BookingServiceOption[] | null;
    canUpdate: boolean;
}

export function AgentBookingServiceField({ value, onChange, catalog, canUpdate }: AgentBookingServiceFieldProps) {
    const t = useTranslations('WhatsAppAgentConfigPage.bookingService');
    const selectedName = value ? (catalog?.find((s) => s.id === value)?.name ?? t('unknownService')) : undefined;
    const problem = bookingServiceProblem(value, catalog);

    return (
        <div className="space-y-2 rounded-lg border p-4" data-help-id="system.whatsapp-agent.field.booking-service">
            <div className="space-y-0.5">
                <Label>{t('label')}</Label>
                <p className="text-sm text-muted-foreground">{t('description')}</p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <ServiceSelector
                    value={value ?? ''}
                    selectedServiceName={selectedName}
                    onValueChange={(serviceId) => onChange(serviceId || null)}
                    triggerText={t('defaultOption', { name: DEFAULT_BOOKING_SERVICE_NAME })}
                    disabled={!canUpdate}
                    className="sm:w-80"
                />
                {value && canUpdate && (
                    <Button type="button" variant="link" size="sm" className="h-auto px-0 sm:px-2" onClick={() => onChange(null)}>
                        {t('useDefault', { name: DEFAULT_BOOKING_SERVICE_NAME })}
                    </Button>
                )}
            </div>
            {problem && (
                <p className="flex items-start gap-1.5 text-sm text-destructive" role="alert">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                        {problem === 'inactive'
                            ? t('problems.inactive', { name: selectedName ?? '' })
                            : t('problems.noDefault', { name: DEFAULT_BOOKING_SERVICE_NAME })}
                    </span>
                </p>
            )}
        </div>
    );
}
