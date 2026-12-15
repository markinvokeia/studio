
'use client';

import { AppointmentFormDialog } from '@/components/appointments/AppointmentFormDialog';
import Calendar, { type CalendarGroupBy, type CalendarGroupingColumn, type CalendarView, type CalendarEvent } from '@/components/calendar/Calendar';
import type { CalendarDragMode, CalendarDragResult, CalendarDraftPreview, CalendarSlotContextMenuContext } from '@/components/calendar/calendar-types';
import { DatePicker } from '@/components/ui/date-picker';
import { CalendarSettingsPopover } from '@/components/calendar/calendar-settings-popover';
import { CalendarSettingsForm } from '@/components/calendar/calendar-settings-form';
import { DEFAULT_CALENDAR_SETTINGS, getCalendarSettings, saveCalendarSettings } from '@/components/calendar/calendar-settings-utils';
import { CalendarGapsPanel } from '@/components/calendar/calendar-gaps-panel';
import { CalendarSearchPanel, CalendarSearchResultsChip, type CalendarSearchResult } from '@/components/calendar/calendar-search-panel';
import { CalendarAgendasPanel } from '@/components/calendar/calendar-agendas-panel';
import { CalendarViewMenu } from '@/components/calendar/calendar-view-menu';
import { CalendarZoomMenu } from '@/components/calendar/calendar-zoom-menu';
import { computeRangeGaps, computeDayGaps, computeDayGapsForIntervals, getBusinessWindow, getAvailableIntervals, computeBlockedRanges, filterExceptionsForSede, gapKey, suggestBlockWindow, suggestEnableWindow, DEFAULT_MIN_GAP_MINUTES, type Gap, type BlockedRange } from '@/components/calendar/calendar-gaps';
import { filterEventsByDayAndGroup, gridStepMinutes } from '@/components/calendar/calendar-utils';
import { DEFAULT_CALENDAR_MODE, DEFAULT_COLOR_BY_STATUS, DEFAULT_EVENT_LABEL_FORMAT, DEFAULT_SLOT_DURATION, DEFAULT_VISIBLE_HOURS_MODE, DURATION_PRESET_MINUTES, HOUR_SLOT_HEIGHT, MINUTES_IN_DAY } from '@/components/calendar/calendar-constants';
import { clinicVisibleHoursRange, countEventsOutsideVisibleHours, customVisibleHoursRange, isOutsideVisibleHours, type ClinicHoursScope, type VisibleHoursRange } from '@/components/calendar/calendar-visible-hours';
import { ReminderFormDialog, type ReminderFormValues } from '@/components/appointments/ReminderFormDialog';
import { ReminderPanel } from '@/components/appointments/ReminderPanel';
import { useCalendarBreakpoint } from '@/hooks/use-calendar-breakpoint';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Command, CommandGroup, CommandItem, CommandList } from '@/components/ui/command';
import {
    Dialog,
    DialogBody,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuSub,
    ContextMenuSubContent,
    ContextMenuSubTrigger,
} from "@/components/ui/context-menu";
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Separator } from '@/components/ui/separator';
import { API_ROUTES } from '@/constants/routes';
import { BUSINESS_CONFIG_PERMISSIONS, PATIENTS_PERMISSIONS, PATIENT_FINANCIAL_VIEW_PERMISSIONS, SYSTEM_PERMISSIONS } from '@/constants/permissions';
import { useToast } from '@/hooks/use-toast';
import { usePermissions } from '@/hooks/usePermissions';
import { useClinicHistory } from '@/hooks/useClinicHistory';
import { Appointment, AppointmentBulkFilterParams, AppointmentDatePreset, AppointmentStatus, Calendar as CalendarType, CalendarColorSources, CalendarItemScope, CalendarItemType, CalendarReminder, CalendarSettings, ClinicSchedule, ClinicException, Invoice, Order, PatientSession, Quote, QuoteItem, ResponsibleContact, Sede, Service, SessionPreloadedService, User as UserType } from '@/lib/types';
import { formatPhoneNumber } from '@/lib/phone-text';
import { getEffectiveAppointmentContact, normalizeResponsibleContact, patchAppointmentsForPatient } from '@/lib/appointment-contact';
import { parseClinicExceptions } from '@/lib/clinic-exceptions';
import { readAppointmentWalkIn } from '@/lib/appointment-walk-in';
import { getDependantContactInfo } from '@/components/patients/patient-form-utils';
import { getDateFnsLocale } from '@/lib/locale';
import { cn, toLocalISOString } from '@/lib/utils';
import { findDoctorCalendar, getSoleDoctor } from '@/lib/sole-doctor';
import { sumServicesDuration, withServiceDurations } from '@/lib/appointment-duration';
import api, { REQUEST_TIMEOUT_MS, isTimeoutError } from '@/services/api';
import { getErrorMessage } from '@/lib/error-utils';
import { getQuoteItems } from '@/services/quotes';
import { fetchFuturePatientAppointments, searchAppointments, type FuturePatientAppointment } from '@/services/appointments';
import { FutureAppointmentsConfirmDialog } from '@/components/appointments/future-appointments-confirm-dialog';
import { useAsyncAction, useKeyedAsyncAction } from '@/hooks/use-async-action';
import { useSlotAvailability } from '@/hooks/use-slot-availability';
import { getSalesServices, getUsersServicesBatch, fetchServicesByIds } from '@/services/services';
import { ColumnDef } from '@tanstack/react-table';
import { addMinutes, differenceInMinutes, eachDayOfInterval, endOfDay, endOfMonth, endOfWeek, format, isSameDay, isValid, parseISO, set, startOfDay, startOfMonth, startOfWeek } from 'date-fns';
import { AlarmClock, AlertTriangle, Ban, BellRing, BookOpenText, Building2, Calendar as CalendarIcon, CalendarClock, CalendarDays, Clock, CalendarPlus, CalendarSearch, CalendarSync, Check, ChevronDown, ClipboardCheck, Edit, FileSpreadsheet, FileText, History, Images, Layers, Link2, Loader2, Palette, PlusCircle, Receipt, RefreshCw, Search, Stethoscope, Trash2, UserCog, UserRound, Users, X, Zap } from 'lucide-react';
import { useTranslations, useLocale } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import * as React from 'react';
import { useTheme } from 'next-themes';
import { ClinicSessionDialog, ClinicSessionFormData } from '@/components/clinic-session-dialog';
import { AppointmentPanel } from '@/components/appointments/AppointmentPanel';
import { AppointmentHistorySheet } from '@/components/appointments/AppointmentHistorySheet';
import { AppointmentQuickView } from '@/components/calendar/appointment-quick-view';
import { resolveAppointmentSedeName } from '@/lib/appointment-slot-text';
import { CopyAppointmentSlotButton } from '@/components/appointments/copy-appointment-slot-button';
import { ReminderQuickView } from '@/components/calendar/reminder-quick-view';
import { AppointmentMobileSheet } from '@/components/calendar/appointment-mobile-sheet';
import { ReminderMobileSheet } from '@/components/calendar/reminder-mobile-sheet';
import { ReminderScopeDialog } from '@/components/appointments/ReminderScopeDialog';
import { PatientCreateDialog } from '@/components/patients/patient-create-dialog';
import { BulkReassignDoctorDialog } from '@/components/appointments/BulkReassignDoctorDialog';
import { BlockSlotDialog, type BlockSlotTarget } from '@/components/appointments/block-slot-dialog';
import { EnableSlotDialog, type EnableSlotTarget } from '@/components/appointments/enable-slot-dialog';
import { PrintScheduleDialog } from '@/components/appointments/PrintScheduleDialog';
import { reassignAppointmentField, type AppointmentReassignChange } from '@/lib/appointment-reassign';
import { ContextEntityPicker } from '@/components/appointments/ContextEntityPicker';
import { InlineAppointmentDraft } from '@/components/calendar/inline-appointment-draft';
import { useVoiceScreen } from '@/hooks/use-voice-screen';
import { clearCalendarVoice, publishCalendarVoice, type CalendarVoiceActions, type CalendarVoiceExportControl, type CalendarVoiceExportStatus, type CalendarVoiceFormPatch, type CalendarVoiceFormRequest } from '@/lib/voice/calendar-bridge';
import { refreshAppointmentFocus, syncUiSelection } from '@/lib/voice/focus';
import { queryDoctorAi } from '@/services/doctor-ai';
import { searchPatientsForVoice } from '@/services/voice';
import { loadPatientFacts } from '@/services/patient-facts';
import { QuickTreatmentDialog } from '@/components/financial/quick-treatment-dialog';
import type { AppointmentFormVoicePatch, AppointmentFormVoiceSnapshot } from '@/components/appointments/AppointmentFormDialog';
import type { FormVoiceControl, SlotDialogVoiceControl, SlotDialogVoiceStatus } from '@/lib/voice/dialog-voice';
import { CALENDAR_VOICE_DOMAIN } from '@/lib/voice/commands/calendar';
import { linkInvoiceToAppointment } from '@/services/billing-links';
import { useBillingWizard } from '@/stores/billing-wizard-store';
import { usePatientLedgerSheet } from '@/stores/patient-ledger-sheet-store';
import { usePatientView } from '@/stores/patient-view-store';
import { usePatientHistorySheet } from '@/stores/patient-history-sheet-store';
import { usePatientAppointmentsSheet } from '@/stores/patient-appointments-sheet-store';
import { usePatientDocumentsSheet } from '@/stores/patient-documents-sheet-store';
import { AppointmentStatusContextItems } from '@/components/appointments/AppointmentStatusMenu';
import { useAppointmentStatus, useCompleteAppointmentWithDocumentCheck } from '@/hooks/use-appointment-status';
import { canReschedule, normalizeAppointmentStatus, normalizeCancellationReason } from '@/constants/appointment-status';
import { useAppointmentStatusDisplay } from '@/hooks/useAppointmentStatusDisplay';
import { resolveEventStatusColors, resolveStatusDisplay } from '@/lib/appointment-status-display';
import { useCalendarStatusDisplayStore } from '@/stores/calendar-status-display-store';
import { buildCalendarTintVars, darkenColor, getOwnAppointmentColor, getReadableTextColor, isWhiteColor, resolveAppointmentColor } from '@/lib/appointment-color';
import { resolveColorSources, useCalendarColorSourceStore } from '@/stores/calendar-color-source-store';
import { useAppointmentReschedule } from '@/hooks/use-appointment-reschedule';
import { CancellationNoteDialog } from '@/components/appointments/CancellationNoteDialog';
import { getAppointmentColumns } from './columns';
import { useCalendarLiveRefresh, CALENDAR_PATCH_EVENT, AVAILABILITY_CHANGED_EVENT, type CalendarChangePayload, type CalendarPatchEventDetail } from '@/hooks/use-calendar-live-refresh';
import { useNotifications } from '@/context/notifications-context';
import { useAuth } from '@/context/AuthContext';
import { canManageReminder, isRecurringReminder, normalizeReminder } from '@/lib/reminders';
import { QuoteFormDialog } from '@/components/sales/quotes/QuoteFormDialog';
import { InvoiceFormDialog } from '@/components/tables/invoices-table';
import { getClinicCurrency } from '@/stores/clinic-info-store';


// ── Notification action deep-link ────────────────────────────────────────────
// Reads ?act=quote|schedule|invoice&patientId=...&patientName=...&date=...&sessionRef=...
// Triggers the corresponding dialog when the page loads from a notification card
// If sessionRef is present, reads pre-loaded AI services from sessionStorage.


interface NotifActCallbacks {
    onQuote: (patientId: string, patientName: string, items?: SessionPreloadedService[], notifId?: string) => void | Promise<void>;
    onSchedule: (
        patientId: string,
        patientName: string,
        date?: string,
        doctorId?: string,
        doctorName?: string,
        items?: SessionPreloadedService[],
        quoteId?: string,
        calendarId?: string,
        notifId?: string,
    ) => void;
    onInvoice: (patientId: string, patientName: string, items?: SessionPreloadedService[], notifId?: string) => void | Promise<void>;
}

interface InlineAppointmentDraftState {
    date: Date;
    context?: { groupBy: 'doctor' | 'calendar' | 'sede'; value: string };
    durationMin: number;
    patient: UserType | null;
    services: Service[];
    doctor: UserType | null;
    calendar: CalendarType | null;
    notes: string;
    /** Título del evento. Solo se edita en las citas importadas de Google Calendar;
     *  en el resto se autogenera a partir de paciente + tratamientos. */
    summary: string;
    color?: string;
    /** "Sin turno (atendido en el momento)". `undefined` = no se tocó y la cita editada no
     *  trajo el dato: no se manda al guardar y el backend conserva el valor. */
    isWalkIn?: boolean;
    /** Set when the inline card is editing an existing appointment (vs creating). */
    editing?: Appointment | null;
    /** When true, saving reschedules instead of updating the original appointment. */
    rescheduling?: boolean;
    /** Quote linked on save. Carried from the notification deep-link; the card has no quote field. */
    quoteId?: string;
    /** Notification whose 'schedule' action is marked done after a successful save. */
    notifId?: string;
    /** Stable signature used to detect changes made after the inline window opened. */
    initialSignature: string;
}

function getInlineDraftSignature(draft: Omit<InlineAppointmentDraftState, 'initialSignature'>): string {
    return JSON.stringify({
        date: draft.date.getTime(),
        durationMin: draft.durationMin,
        patientId: draft.patient?.id ? String(draft.patient.id) : '',
        serviceIds: draft.services.map((service) => String(service.id)),
        doctorId: draft.doctor?.id ? String(draft.doctor.id) : '',
        calendarId: draft.calendar?.id ? String(draft.calendar.id) : '',
        notes: draft.notes,
        summary: draft.summary,
        color: draft.color ?? '',
        walkIn: draft.isWalkIn === true,
    });
}

function createInlineDraftState(draft: Omit<InlineAppointmentDraftState, 'initialSignature'>): InlineAppointmentDraftState {
    return { ...draft, initialSignature: getInlineDraftSignature(draft) };
}

function NotificationActDeepLink({ onQuote, onSchedule, onInvoice }: NotifActCallbacks) {
    const searchParams = useSearchParams();
    // Keep callbacks in a ref so they don't need to be listed as deps.
    const cbRef = React.useRef({ onQuote, onSchedule, onInvoice });
    React.useEffect(() => { cbRef.current = { onQuote, onSchedule, onInvoice }; });

    React.useEffect(() => {
        const act = searchParams.get('act');
        const patientId = searchParams.get('patientId');
        if (!act || !patientId) return;

        const patientName = searchParams.get('patientName') ?? '';
        const sessionRef = searchParams.get('sessionRef');
        const { onQuote, onSchedule, onInvoice } = cbRef.current;

        // Limpiar la URL inmediatamente para que un segundo click en la misma
        // notificación vuelva a disparar el efecto (searchParams cambia → vacío → params).
        // Usar replaceState evita una re-navegación/re-render de Next.js.
        try {
            window.history.replaceState(null, '', window.location.pathname);
        } catch { /* no-op */ }

        // Leer servicios pre-cargados por IA desde sessionStorage
        let preloadedItems: SessionPreloadedService[] | undefined;
        if (sessionRef) {
            try {
                const raw = sessionStorage.getItem(`notif-services:${sessionRef}`);
                if (raw) {
                    preloadedItems = JSON.parse(raw) as SessionPreloadedService[];
                    sessionStorage.removeItem(`notif-services:${sessionRef}`);
                }
            } catch {
                // sessionStorage no disponible — continuar sin pre-carga
            }
        }

        const notifId = searchParams.get('notifId') ?? undefined;

        if (act === 'quote') {
            onQuote(patientId, patientName, preloadedItems, notifId);
        } else if (act === 'schedule') {
            onSchedule(
                patientId,
                patientName,
                searchParams.get('date') ?? undefined,
                searchParams.get('doctorId') ?? undefined,
                searchParams.get('doctorName') ?? undefined,
                preloadedItems,
                searchParams.get('quoteId') ?? undefined,
                searchParams.get('calendarId') ?? undefined,
                notifId,
            );
        } else if (act === 'invoice') {
            onInvoice(patientId, patientName, preloadedItems, notifId);
        }
    }, [searchParams]);

    return null;
}

// ─────────────────────────────────────────────────────────────────────────────

const CALENDAR_COLORS = [
    'hsl(210, 80%, 55%)',
    'hsl(150, 70%, 45%)',
    'hsl(340, 80%, 60%)',
    'hsl(45, 90%, 55%)',
    'hsl(270, 70%, 65%)',
    'hsl(180, 60%, 40%)',
    'hsl(0, 75%, 55%)',
];

const GOOGLE_CALENDAR_COLORS = [
    { id: "1", hex: "#a4bdfc" }, // Lavender
    { id: "2", hex: "#7ae7bf" }, // Sage
    { id: "3", hex: "#dbadff" }, // Grape
    { id: "4", hex: "#ff887c" }, // Flamingo
    { id: "5", hex: "#fbd75b" }, // Banana
    { id: "6", hex: "#ffb878" }, // Tangerine
    { id: "7", hex: "#46d6db" }, // Peacock
    { id: "8", hex: "#e1e1e1" }, // Graphite
    { id: "9", hex: "#5484ed" }, // Blueberry
    { id: "10", hex: "#51b749" },// Basil
    { id: "11", hex: "#dc2127" },// Tomato
];

const colorMap = new Map(GOOGLE_CALENDAR_COLORS.map(c => [c.id, c.hex]));

/**
 * Overlap among the loaded appointments: any non-cancelled appointment of the same
 * doctor OR the same room whose span intersects the draft (including one that
 * started earlier and is still running). Without doctor and room, any.
 */
function inlineDraftOverlaps(draft: InlineAppointmentDraftState, appointments: Appointment[]): boolean {
    const draftStart = draft.date.getTime();
    const draftEnd = addMinutes(draft.date, draft.durationMin || 30).getTime();
    return appointments.some((a) => {
        if (a.status === 'cancelled') return false;
        if (draft.editing && String(a.id) === String(draft.editing.id)) return false;
        const sameDoctor = !!draft.doctor && String(a.doctorId) === String(draft.doctor.id);
        const sameRoom = !!draft.calendar && String(a.calendar_source_id) === String(draft.calendar.id);
        if ((draft.doctor || draft.calendar) && !sameDoctor && !sameRoom) return false;
        const s = a.start?.dateTime ? parseISO(a.start.dateTime.replace(/Z$/, '')).getTime() : NaN;
        const e = a.end?.dateTime ? parseISO(a.end.dateTime.replace(/Z$/, '')).getTime() : s;
        return !Number.isNaN(s) && s < draftEnd && e > draftStart;
    });
}

/** Color precedence shown on the card: explicit background > service > doctor > calendar. */
function inlineDraftAccentColor(draft: InlineAppointmentDraftState): string | undefined {
    const selectedColor = draft.color ? colorMap.get(draft.color) : undefined;
    return selectedColor || draft.services[draft.services.length - 1]?.color
        || (draft.doctor as any)?.color || getGoogleCalendarColorHex((draft.calendar as any)?.color) || undefined;
}

const colorIdByHex = new Map(GOOGLE_CALENDAR_COLORS.map(c => [c.hex.toLowerCase(), c.id]));
const UNASSIGNED_CALENDAR_GROUP_ID = '__calendar-items-unassigned__';
const CALENDAR_ITEMS_DOCTOR_GROUP_ID = '__calendar-items-doctor-column__';

function getGoogleCalendarColorId(value?: string | null): string | undefined {
    const rawColor = (value || '').trim();
    if (!rawColor) return undefined;
    if (colorMap.has(rawColor)) return rawColor;
    return colorIdByHex.get(rawColor.toLowerCase());
}

function getGoogleCalendarColorHex(value?: string | null): string | undefined {
    const colorId = getGoogleCalendarColorId(value);
    return colorId ? colorMap.get(colorId) : value || undefined;
}

/**
 * Parses the `date` carried by the "schedule next appointment" notification
 * deep-link. Accepts 'yyyy-MM-dd' and full ISO strings (the trailing Z is
 * dropped so it reads as local time, like everywhere else on this page). When
 * only a date is given, the current time is used — same rule as the invoke
 * dialog, which falls back to `format(new Date(), 'HH:mm')`.
 */
function parseNotifScheduleDate(raw: string | undefined): Date {
    const now = new Date();
    if (!raw) return now;
    const parsed = parseISO(raw.trim().replace(/Z$/, ''));
    if (!isValid(parsed)) return now;
    if (parsed.getHours() !== 0 || parsed.getMinutes() !== 0) {
        return set(parsed, { seconds: 0, milliseconds: 0 });
    }
    return set(parsed, { hours: now.getHours(), minutes: now.getMinutes(), seconds: 0, milliseconds: 0 });
}

// Valores que el mapeo deja cuando la cita no trae paciente o tratamiento
// (típico de eventos importados desde Google Calendar). En la tarjeta del
// calendario no aportan nada, así que se tratan como vacíos.
const EVENT_LABEL_PLACEHOLDERS = new Set(['n/a', 'na', '-', '--']);
function cleanEventLabelPart(value: string | null | undefined, noneLabel: string): string {
    const trimmed = (value || '').trim();
    if (!trimmed) return '';
    const normalized = trimmed.toLowerCase();
    if (EVENT_LABEL_PLACEHOLDERS.has(normalized)) return '';
    if (normalized === noneLabel.trim().toLowerCase()) return '';
    return trimmed;
}

// Tratamientos de la cita, para las etiquetas que los muestran.
//
// No se puede usar el `summary` tal cual: se autogenera como "Paciente - Tratamientos"
// (ver AppointmentFormDialog y la tarjeta inline), así que repetiría el nombre del
// paciente en la etiqueta. La fuente buena es `services`; el summary queda solo como
// respaldo para las citas que no lo traen, y en ese caso se le saca el prefijo.
function buildTreatmentPart(appt: Appointment, patient: string, noneLabel: string): string {
    const fromServices = (appt.services ?? [])
        .map((service) => (service?.name || '').trim())
        .filter(Boolean)
        .join(', ');
    let treatment = fromServices;
    if (!treatment) {
        const raw = cleanEventLabelPart(appt.summary || appt.service_name, noneLabel);
        const prefix = patient ? `${patient.toLowerCase()} - ` : '';
        treatment = prefix && raw.toLowerCase().startsWith(prefix) ? raw.slice(prefix.length).trim() : raw;
    }
    // Cuando el summary ya ocupa el lugar del paciente (citas importadas de Google, que
    // no traen uno) no se repite como tratamiento.
    return treatment === patient ? '' : treatment;
}

// Builds the label shown on each appointment by concatenating its fields
// according to the configured format (see EVENT_LABEL_FORMATS).
function buildEventLabel(appt: Appointment, start: Date, fmt: string, noneLabel: string): string {
    const time = format(start, 'HH:mm');
    const summary = cleanEventLabelPart(appt.summary, noneLabel);
    // Los formatos configurables componen la etiqueta de las citas de la app. Las
    // importadas de Google muestran el summary del evento tal cual — es su único
    // título real — ocupando el lugar que cada formato le da al paciente, así que la
    // hora conserva su posición. No se les suma ni notas ni tratamiento.
    const isImported = appt.imported_from_google === true;
    // El `|| summary` es el respaldo para las citas de Google anteriores a la marca
    // (no se hizo backfill de `imported_from_google`): sin paciente, el mapeo deja
    // 'N/A', que `cleanEventLabelPart` vacía, y sin esto quedarían con solo la hora.
    const patient = isImported ? summary : (cleanEventLabelPart(appt.patientName, noneLabel) || summary);
    const treatment = isImported ? '' : buildTreatmentPart(appt, patient, noneLabel);
    const notes = isImported ? '' : (appt.notes || '').trim();
    // Solo lo usa el formato que lo pide, y solo si el paciente (o su responsable,
    // cuando el paciente no tiene teléfono propio) lo tiene cargado.
    const phone = isImported ? '' : formatPhoneNumber(cleanEventLabelPart(getEffectiveAppointmentContact(appt).phone, noneLabel));
    if (fmt === 'patient_treatment_time') {
        return [patient, treatment, time].filter(Boolean).join(' ');
    }
    if (fmt === 'time_patient_notes_treatment') {
        // Como el default, pero con el teléfono del paciente después del nombre y el
        // tratamiento dentro del paréntesis. Se omite lo que falte, y sin notas ni
        // tratamiento no se muestra el paréntesis.
        const base = [time, patient, phone].filter(Boolean).join(' ');
        const extras = [notes, treatment].filter(Boolean).join(', ');
        return extras ? `${base} (${extras})` : base;
    }
    if (fmt === 'time_treatment_patient_notes') {
        // El tratamiento va antes que el paciente: en las clínicas que lo usan lo que
        // se escanea de la grilla es qué se hace en cada hueco, no quién viene. El
        // teléfono va detrás del paciente, como en `time_patient_notes_treatment`.
        const base = [time, treatment, patient, phone].filter(Boolean).join(' ');
        return notes ? `${base} (${notes})` : base;
    }
    // default: time_patient_notes -> "HH:mm Patient (Notes)"
    const base = [time, patient].filter(Boolean).join(' ');
    return notes ? `${base} (${notes})` : base;
}

/** Clave de localStorage del panel de agendas fijo (preferencia por navegador). */
const AGENDAS_PANEL_PINNED_KEY = 'calendar-agendas-panel-pinned';

/** Clave de localStorage de la agenda que el modo personalizado está mostrando. */
const PERSONALIZED_CALENDAR_KEY = 'calendar-personalized-agenda';

const SETTINGS_VIEW_MAP: Record<string, CalendarView> = {
    day: 'day',
    '2_days': '2-day',
    '3_days': '3-day',
    week: 'week',
    month: 'month',
    agenda: 'schedule',
};


/** Mínimo de caracteres para disparar la búsqueda global de citas. */
const SEARCH_MIN_CHARS = 2;
/** Inactividad (ms) antes de lanzar el pedido de búsqueda. */
const SEARCH_DEBOUNCE_MS = 350;

async function getAppointments(
    calendarSourceIds: string[],
    startDate: Date,
    endDate: Date,
    calendars: CalendarType[],
    services: Service[],
    doctors: UserType[],
    t: (key: string) => string,
    colorSourcesFor?: (calendarId: string) => CalendarColorSources,
): Promise<Appointment[]> {
    if (!isValid(startDate) || !isValid(endDate)) {
        console.error("Invalid start or end date provided to getAppointments");
        return [];
    }
    const formatDateForAPI = (date: Date) => format(date, 'yyyy-MM-dd HH:mm:ss');

    try {
        const query: any = {
            startingDateAndTime: formatDateForAPI(startDate),
            endingDateAndTime: formatDateForAPI(endDate),
        };
        // Filtra ids vacíos: un '' colado en la lista haría que el backend reciba
        // `calendar_source_ids=` (o `12,`) y la query revienta al castear a bigint.
        const cleanCalendarIds = calendarSourceIds.filter(Boolean);
        if (cleanCalendarIds.length > 0) {
            query.calendar_source_ids = cleanCalendarIds.join(',');
        }
        const data = await api.get(API_ROUTES.USERS_APPOINTMENTS, query);
        let appointmentsData: any[] = [];

        if (Array.isArray(data) && data.length > 0 && 'json' in data[0]) {
            appointmentsData = data.map(item => item.json);
        } else if (Array.isArray(data)) {
            appointmentsData = data;
        }

        if (!Array.isArray(appointmentsData)) {
            console.error("Fetched data could not be resolved to an array:", data);
            return [];
        }

        return appointmentsData
            .map((apiAppt: any) => mapApiAppointmentRow(apiAppt, calendars, services, doctors, t, colorSourcesFor))
            .filter((apt): apt is Appointment => apt !== null);
    } catch (error) {
        console.error("Failed to fetch appointments:", error);
        // Se re-lanza para que `loadAppointments` pueda mostrar el error (en vez de
        // una agenda vacía que parece "no hay citas").
        throw error;
    }
}

/**
 * Mapea una fila cruda de cita del backend (misma forma en `/users_appointments`
 * y en `/appointments/search`) al modelo `Appointment` de la app: resuelve color
 * con su cadena de fallbacks, doctor, servicios y los alias snake/camel de los
 * nombres. Devuelve null si la fila no trae un inicio válido.
 */
function mapApiAppointmentRow(
    apiAppt: any,
    calendars: CalendarType[],
    services: Service[],
    doctors: UserType[],
    t: (key: string) => string,
    colorSourcesFor?: (calendarId: string) => CalendarColorSources,
): Appointment | null {
            // Handle both structure where start is an object or a direct string
            const startNode = apiAppt.start_time || apiAppt.start;
            const appointmentDateTimeStr = typeof startNode === 'string' ? startNode : (startNode?.dateTime);

            if (!appointmentDateTimeStr) {
                console.warn("Appointment missing start time:", apiAppt);
                return null;
            }

            const appointmentDateTime = parseISO(appointmentDateTimeStr.replace(/Z$/, ''));
            if (isNaN(appointmentDateTime.getTime())) {
                console.error("Invalid appointment date:", appointmentDateTimeStr, apiAppt);
                return null;
            }

            // Normalize fields prioritizing snake_case from backend
            const calendarSourceId = apiAppt.calendar_source_id != null ? String(apiAppt.calendar_source_id) : '';
            const calendar = calendars.find(c => String(c.id) === calendarSourceId);

            const doctorId = apiAppt.doctor_id || apiAppt.doctorId || apiAppt.doctorid || apiAppt.assignee_id;
            const doctorEmail = apiAppt.doctor_email || apiAppt.doctorEmail || apiAppt.doctoremail || apiAppt.assignee_email;
            const doctor = doctors.find(d => String(d.id) === String(doctorId) || (doctorEmail && d.email === doctorEmail));

            // Try to find a service match from summary or from the services array if it exists
            const apiApptServices = Array.isArray(apiAppt.services) ? apiAppt.services : [];
            const service = services.find(s =>
                s.name === apiAppt.summary ||
                String(s.id) === String(apiAppt.service_id) ||
                apiApptServices.some((as: any) => String(as.id) === String(s.id))
            );

            const appointmentColorId = getGoogleCalendarColorId(apiAppt.color) || '';
            const rawOwnColor = appointmentColorId ? colorMap.get(appointmentColorId) : apiAppt.color;
            // Un valor que no es hex/hsl (p. ej. un id de paleta desconocido) no es un color usable.
            const ownColor = typeof rawOwnColor === 'string' && (rawOwnColor.startsWith('#') || rawOwnColor.startsWith('hsl'))
                ? rawOwnColor
                : undefined;

            // Cadena: color propio > servicio > doctor > calendario. Los niveles que la
            // clínica (o este calendario) desactivó en Colores de Calendario se saltan;
            // `colorSource` anota cuál ganó para distinguir asignado de heredado.
            const { color: finalColor, colorSource } = resolveAppointmentColor({
                ownColor,
                serviceColor: service?.color,
                doctorColor: doctor?.color,
                calendarColor: getGoogleCalendarColorHex(calendar?.color),
                sources: colorSourcesFor?.(calendarSourceId),
            });

            const patientId = apiAppt.patient_id || apiAppt.patientId || apiAppt.patientid || apiAppt.user_id || apiAppt.userid;
            const patientName = apiAppt.patient_name || apiAppt.patientName || apiAppt.patientname || apiAppt.user_name || apiAppt.username || (apiAppt.attendees && apiAppt.attendees.length > 0 ? apiAppt.attendees.map((a: any) => a.email).join(', ') : 'N/A');
            const doctorName = apiAppt.doctor_name || apiAppt.doctorName || apiAppt.doctorname || apiAppt.assignee_name || doctor?.name || 'Doctor';

            const endNode = apiAppt.end_time || apiAppt.end;
            const rawEndDateTimeStr = typeof endNode === 'string' ? endNode : (endNode?.dateTime);
            let endDateTimeStr = rawEndDateTimeStr;
            const parsedEnd = endDateTimeStr ? parseISO(endDateTimeStr.replace(/Z$/, '')) : null;
            if (!parsedEnd || !isValid(parsedEnd) || parsedEnd.getTime() <= appointmentDateTime.getTime()) {
                endDateTimeStr = format(addMinutes(appointmentDateTime, 15), "yyyy-MM-dd'T'HH:mm:ss");
            }

            const appointment: Appointment = {
                id: String(apiAppt.appointment_id || apiAppt.appointmentId || apiAppt.appointmentid || apiAppt.id || ''),
                patientId: String(patientId || ''),
                patientName: patientName,
                patientEmail: apiAppt.patient_email || apiAppt.patientEmail || apiAppt.patientemail || apiAppt.user_email,
                patientPhone: apiAppt.patient_phone || apiAppt.patientPhone || apiAppt.patientphone || apiAppt.user_phone || apiAppt.phone_number,
                responsibleContact: normalizeResponsibleContact(
                    apiAppt.responsible_contact ?? apiAppt.responsibleContact,
                ),
                doctorId: String(doctorId || ''),
                doctorName: doctorName,
                doctorEmail: doctorEmail || doctor?.email || '',
                summary: apiAppt.summary || t('createDialog.none'),
                service_name: apiAppt.summary || t('createDialog.none'),
                description: apiAppt.description || '',
                notes: apiAppt.notes || '',
                date: format(appointmentDateTime, 'yyyy-MM-dd'),
                time: format(appointmentDateTime, 'HH:mm'),
                status: normalizeAppointmentStatus(apiAppt.status),
                cancellation_reason: normalizeCancellationReason(
                    apiAppt.cancellation_reason || apiAppt.cancellationReason || apiAppt.cancellationreason,
                ),
                cancellation_note: apiAppt.cancellation_note || apiAppt.cancellationNote || apiAppt.cancellationnote || null,
                created_at: apiAppt.created_at || apiAppt.createdat,
                google_calendar_id: apiAppt.google_calendar_id || apiAppt.googleCalendarId || undefined,
                googleEventId: apiAppt.google_event_id || apiAppt.googleEventId || apiAppt.googleeventid || apiAppt.id,
                imported_from_google: Boolean(
                    apiAppt.imported_from_google ?? apiAppt.importedFromGoogle ?? apiAppt.importedfromgoogle,
                ),
                is_walk_in: readAppointmentWalkIn(apiAppt),
                calendar_source_id: calendarSourceId,
                calendar_name: apiAppt.organizer?.displayName || calendar?.name || apiAppt.calendar_name,
                color: finalColor,
                colorId: appointmentColorId,
                colorSource,
                start: typeof startNode === 'string' ? { dateTime: startNode } : startNode,
                end: { dateTime: endDateTimeStr },
                services: Array.isArray(apiAppt.services) ? apiAppt.services.map((s: any) => ({
                    id: String(s.id),
                    name: s.name || '',
                    price: Number(s.price || 0),
                    category: '',
                    duration_minutes: Number(s.duration_minutes) || 0,
                    is_active: true
                } as Service)) : [],
                quote_id: apiAppt.quote_id || apiAppt.quoteId || apiAppt.quoteid || undefined,
                quote_doc_no: apiAppt.quote_doc_no || apiAppt.quoteDocNo || apiAppt.quotedocno || apiAppt.doc_no || apiAppt.docNo || apiAppt.docno || undefined,
                invoice_id: apiAppt.invoice_id != null ? String(apiAppt.invoice_id) : null,
            };

            return appointment;
}

/**
 * Resuelve el contacto del responsable de un paciente recién editado, para
 * parchar las citas que lo tienen como paciente. `getDependantContactInfo`
 * toma el id del paciente (no del responsable) y hace el mismo join que usa
 * la ficha de paciente (`/user_dependant`).
 */
async function resolveResponsibleContact(patient: UserType): Promise<ResponsibleContact | null> {
    if (!patient.is_dependent || !patient.responsible_contact_id) return null;
    const info = await getDependantContactInfo(patient.id);
    if (!info) return null;
    return {
        id: info.id,
        name: info.name,
        email: info.email ?? null,
        phone_number: info.phone_number ?? null,
        address: info.address ?? null,
    };
}

/**
 * Lleva una fecha cruda venida del backend (Postgres vía n8n) a un string que
 * `parseISO` / `new Date` aceptan. n8n puede mandar un `Date`, un ISO con `T`/`Z`,
 * o el formato de Postgres con espacio y offset corto (`2026-09-15 14:00:00+00`),
 * que `parseISO` rechaza — de ahí que el patch "no hacía nada" o dejaba la cita
 * con 15 min de duración.
 */
function toParseableDateString(v: unknown): string | undefined {
    if (v == null) return undefined;
    if (v instanceof Date) return isValid(v) ? v.toISOString() : undefined;
    const raw = String(v).trim();
    if (!raw) return undefined;
    let s = raw.replace(/^(\d{4}-\d{2}-\d{2})[ ]/, '$1T'); // espacio → 'T'
    s = s.replace(/([+-]\d{2})$/, '$1:00');                // '+00' → '+00:00'
    return s;
}

/**
 * Normaliza la fila cruda de un evento `calendar_changed` (SSE) a la forma que
 * espera `mapApiAppointmentRow`: alias y saneo de fechas (`start_datetime` →
 * `start`) y `services` como objetos `{id,name,price}` (el backend las manda como
 * array de nombres, o `[null]` cuando no hay).
 */
function normalizePatchRow(ev: Record<string, any>): any {
    const row: any = { ...ev };
    const start = toParseableDateString(row.start ?? row.start_datetime);
    const end = toParseableDateString(row.end ?? row.end_datetime);
    if (start) { row.start = start; row.start_datetime = start; }
    if (end) { row.end = end; row.end_datetime = end; }
    if (Array.isArray(row.services)) {
        row.services = row.services
            .filter((s: unknown) => s != null)
            // Un item string es sólo el nombre (feeder viejo `json_agg(sc.name)`):
            // se deja `id` vacío a propósito. Si se le pusiera el nombre como id,
            // al re-editar la cita el form mandaría ese nombre en `service_ids` y
            // el backend responde 400. Con id vacío el form lo descarta al guardar.
            .map((s: any) => (typeof s === 'string'
                ? { id: '', name: s, price: 0 }
                : { id: s.id != null ? String(s.id) : '', name: s.name ?? '', price: Number(s.price ?? 0) }));
    }
    return row;
}

/**
 * Combina la cita que ya está en la grilla con la mapeada del evento,
 * conservando los campos "ricos" (nombres, contacto, servicios, notas) cuando el
 * evento no los trajo. Las ramas de color / cancelación / movida entre agendas
 * publican sólo columnas crudas de `appointments`, así que sin esto se perderían
 * el nombre del paciente, los servicios, etc. hasta la próxima recarga completa.
 */
function mergePatchedAppointment(existing: Appointment, mapped: Appointment, ev: Record<string, any>): Appointment {
    // `sent` = el evento incluyó la columna (aunque sea vacía); `filled` = además
    // trae un valor útil. summary/description/notes/status/fechas/color siempre
    // van del evento (para poder vaciarlos); nombres/contacto/servicios sólo si
    // el evento los trajo (las ramas color/cancel/move mandan la fila cruda).
    const filled = (k: string) => ev[k] !== undefined && ev[k] !== null && ev[k] !== '';
    const hasDoctor = filled('doctor_name') || filled('assignee_id');
    return {
        ...existing,
        ...mapped,
        patientName: filled('patient_name') ? mapped.patientName : existing.patientName,
        patientEmail: filled('patient_email') ? mapped.patientEmail : existing.patientEmail,
        patientPhone: filled('patient_phone') ? mapped.patientPhone : existing.patientPhone,
        responsibleContact: filled('responsible_contact') ? mapped.responsibleContact : existing.responsibleContact,
        doctorName: hasDoctor ? mapped.doctorName : existing.doctorName,
        doctorEmail: hasDoctor ? mapped.doctorEmail : existing.doctorEmail,
        // Sólo se acepta la lista de servicios del evento si trae ids reales
        // (feeder nuevo con `jsonb_build_object`). Si son sólo nombres se conserva
        // la de la cita ya cargada (que sí tiene ids del REST) para no romper la
        // próxima edición.
        services: (Array.isArray(ev.services) && (mapped.services ?? []).every((s) => s.id))
            ? mapped.services
            : existing.services,
        quote_doc_no: (filled('quote_doc_no') || filled('doc_no')) ? mapped.quote_doc_no : existing.quote_doc_no,
    };
}

async function getReminders(startDate: Date, endDate: Date, userId?: string | null): Promise<CalendarReminder[]> {
    if (!isValid(startDate) || !isValid(endDate)) return [];
    if (!userId) return [];
    const formatDateForAPI = (date: Date) => format(date, 'yyyy-MM-dd HH:mm:ss');

    try {
        // `userId` solo sirve de gate: sin sesión no se pide nada. No se manda
        // `created_by` porque el endpoint devuelve los ítems de todo el staff y el
        // filtrado por visibilidad se hace en el cliente (ver `reminderEvents`); mandarlo
        // invitaba a "arreglar" el backend para honrarlo y dejar de ver lo compartido.
        const response = await api.get(API_ROUTES.REMINDERS, {
            from: formatDateForAPI(startDate),
            to: formatDateForAPI(endDate),
        });
        const remindersData = Array.isArray(response)
            ? response
            : (response?.reminders || response?.data || response?.result || []);

        return remindersData
            .map(normalizeReminder)
            .filter((reminder: CalendarReminder | null): reminder is CalendarReminder => reminder !== null);
    } catch (error) {
        console.error("Failed to fetch reminders:", error);
        throw error;
    }
}

async function getCalendars(): Promise<CalendarType[]> {
    try {
        const data = await api.get(API_ROUTES.CALENDARS);
        const calendarsData = Array.isArray(data) ? data : (data.calendars || data.data || data.result || []);
        return calendarsData
            // El backend (`users_appointments`) excluye en duro las agendas
            // inactivas (`WHERE c.is_active IS TRUE`). Si se mostraran acá, se
            // podrían seleccionar/crear citas en una agenda cuyas citas nunca
            // vuelven — grilla vacía sin explicación. Se filtran para que la
            // vista de citas sea consistente con lo que el backend devuelve.
            .filter((apiCalendar: any) => apiCalendar.is_active !== false)
            .map((apiCalendar: any, index: number) => ({
                id: String(apiCalendar.id),
                name: apiCalendar.name,
                google_calendar_id: apiCalendar.google_calendar_id,
                is_active: apiCalendar.is_active,
                color: apiCalendar.color || CALENDAR_COLORS[index % CALENDAR_COLORS.length],
                sede_id: apiCalendar.sede_id ? String(apiCalendar.sede_id) : undefined,
                sede_name: apiCalendar.sede_name || undefined,
            }));
    } catch (error) {
        console.error("Failed to fetch calendars:", error);
        throw error;
    }
}

async function getSedes(): Promise<Sede[]> {
    try {
        const data = await api.get(API_ROUTES.SEDES, { page: '1', limit: '200' });
        const raw = Array.isArray(data) ? data : (data.sedes || data.data || []);
        return raw.map((s: any) => ({
            id: String(s.id),
            clinic_id: String(s.clinic_id),
            name: s.name || '',
            is_active: s.is_active !== undefined ? s.is_active : true,
        }));
    } catch (error) {
        console.error("Failed to fetch sedes:", error);
        throw error;
    }
}

async function getServices(): Promise<Service[]> {
    try {
        // Todo el catálogo: la voz y las listas de la agenda solo conocen los servicios cargados acá
        // (con 100, un catálogo más grande dejaba afuera, por ejemplo, «Limpieza y profilaxis»).
        const result = await getSalesServices({ limit: 500 });
        return result.items.map((s: any) => ({ ...s, id: String(s.id) }));
    } catch (error) {
        console.error("Failed to fetch services:", error);
        throw error;
    }
}

async function getDoctors(): Promise<UserType[]> {
    try {
        const data = await api.get(API_ROUTES.USERS, { filter_type: 'DOCTOR' });

        let doctorsData = [];
        if (Array.isArray(data) && data.length > 0) {
            const firstElement = data[0];
            if (firstElement.json && typeof firstElement.json === 'object') {
                doctorsData = firstElement.json.data || [];
            } else if (firstElement.data) {
                doctorsData = firstElement.data;
            }
        } else if (typeof data === 'object' && data !== null && data.data) {
            doctorsData = data.data;
        }

        return doctorsData.map((d: any) => ({ ...d, id: String(d.id) }));
    } catch (error) {
        console.error("Failed to fetch doctors:", error);
        throw error;
    }
}


// Builds a map of doctorId -> calendars the doctor has access to, from the full
// calendar_users association list. Used to limit the calendar picker per doctor.
async function getDoctorCalendarMap(calendars: CalendarType[]): Promise<Map<string, CalendarType[]>> {
    const map = new Map<string, CalendarType[]>();
    try {
        const data = await api.get(API_ROUTES.CALENDAR_USERS_SEARCH);
        const raw = Array.isArray(data) ? data : (data?.calendar_users || data?.data || []);
        const calendarById = new Map(calendars.map(c => [String(c.id), c]));
        for (const item of raw) {
            const userId = String(item.user_id ?? item.id ?? '');
            const calendarId = String(item.calendar_source_id ?? '');
            if (!userId || !calendarId) continue;
            const calendar = calendarById.get(calendarId);
            if (!calendar) continue;
            const existing = map.get(userId) ?? [];
            existing.push(calendar);
            map.set(userId, existing);
        }
    } catch (error) {
        console.error('Failed to fetch calendar users map:', error);
    }
    return map;
}

/** Comandos de voz de esta pantalla (los del calendario). */
const CALENDAR_VOICE_DOMAINS = [CALENDAR_VOICE_DOMAIN];

export default function AppointmentsPage() {
    const breakpoint = useCalendarBreakpoint();
    const isMobile = breakpoint === 'mobile';

    const t = useTranslations('AppointmentsPage');
    const tCalendar = useTranslations('Calendar');
    const tColumns = useTranslations('AppointmentsColumns');
    const tStatus = useTranslations('AppointmentStatus');
    const tStatusMenu = useTranslations('AppointmentStatusMenu');
    const tReschedule = useTranslations('AppointmentReschedule');
    const tGeneral = useTranslations('General');
    const tUserRoles = useTranslations('UserRoles');
    const tToasts = useTranslations('AppointmentsPage.toasts');
    const tLoadErrors = useTranslations('AppointmentsPage.loadErrors');
    const tCommon = useTranslations('Common');
    const tOrderStatus = useTranslations('OrderStatus');
    const tReminders = useTranslations('Reminders');
    const tEnableSlot = useTranslations('AppointmentsPage.enableSlot');
    const tBlockSlot = useTranslations('AppointmentsPage.blockSlot');
    const tPanel = useTranslations('AppointmentPanel');
    const tInline = useTranslations('AppointmentsPage.inlineCreate');
    const tGaps = useTranslations('Calendar.gaps');
    const tSearch = useTranslations('Calendar.search');
    const tDrag = useTranslations('Calendar.drag');
    const tConfirmClose = useTranslations('ConfirmCloseDialog');
    const locale = useLocale();
    const gapsDateLocale = getDateFnsLocale(locale);

    const { refreshNotifications: refreshReminders, markSessionAction } = useNotifications();
    const { user } = useAuth();
    const { open: openBillingWizard } = useBillingWizard();
    const { open: openAccountStatement } = usePatientLedgerSheet();
    const { open: openPatientView, lastUpdatedPatient } = usePatientView();
    const { open: openPatientHistory } = usePatientHistorySheet();
    const { open: openPatientAppointments } = usePatientAppointmentsSheet();
    const { open: openPatientDocuments } = usePatientDocumentsSheet();
    const { hasPermission, hasAnyPermission } = usePermissions();
    const canCreateInlinePatient = hasPermission(PATIENTS_PERMISSIONS.CREATE);
    const canEditInlinePatient = hasPermission(PATIENTS_PERMISSIONS.UPDATE);
    // "Ver estado de cuenta" abre el ledger financiero consolidado del paciente.
    const canViewPatientStatement = hasAnyPermission([...PATIENT_FINANCIAL_VIEW_PERMISSIONS]);
    // Hasta ahora la rejilla no escribía nada, así que la página no gateaba este
    // permiso (el único call-site de la app estaba en AppointmentPanel). Mover o
    // redimensionar una cita sí es escritura.
    const canUpdateAppointments = hasPermission(BUSINESS_CONFIG_PERMISSIONS.APPOINTMENT_UPDATE);
    // Habilita el botón de historial en la ventana flotante del modo custom — mismo
    // permiso que gatea la sección de historial dentro del panel lateral completo.
    const canViewAppointmentHistory = hasPermission(SYSTEM_PERMISSIONS.AUDIT_LOG_VIEW_LIST);

    const { toast } = useToast();
    const { reschedule: rescheduleAppointment } = useAppointmentReschedule();

    /** Mensaje legible de un error de mutación. Traduce el timeout al texto estándar
     *  (que además avisa que el cambio pudo haberse guardado igual). */
    const describeError = React.useCallback(
        (error: unknown, fallback: string) => (isTimeoutError(error) ? tCommon('timeoutError') : getErrorMessage(error) || fallback),
        [tCommon],
    );

    const [appointments, setAppointments] = React.useState<Appointment[]>([]);
    const [reminders, setReminders] = React.useState<CalendarReminder[]>([]);
    const [calendars, setCalendars] = React.useState<CalendarType[]>([]);
    const [sedes, setSedes] = React.useState<Sede[]>([]);
    const [services, setServices] = React.useState<Service[]>([]);
    const [doctors, setDoctors] = React.useState<UserType[]>([]);
    const [doctorServiceMap, setDoctorServiceMap] = React.useState<Map<string, Service[]>>(new Map());
    const [doctorCalendarMap, setDoctorCalendarMap] = React.useState<Map<string, CalendarType[]>>(new Map());
    const [selectedCalendarIds, setSelectedCalendarIds] = React.useState<string[]>([]);
    const [isDataLoading, setIsDataLoading] = React.useState(true);
    // Falló la carga del esqueleto (agendas/servicios/doctores): la grilla no se
    // puede usar y se ofrece reintentar en vez de mostrar una agenda vacía.
    const [initialLoadError, setInitialLoadError] = React.useState(false);
    // Falló la última carga de citas: se mantienen los datos previos y se avisa.
    const [appointmentsError, setAppointmentsError] = React.useState(false);
    const [isCreateOpen, setCreateOpen] = React.useState(false);
    const [isPrintScheduleOpen, setIsPrintScheduleOpen] = React.useState(false);
    const [isRefreshing, setIsRefreshing] = React.useState(false);
    const [fetchRange, setFetchRange] = React.useState<{ start: Date; end: Date } | null>(null);
    /** Último rango cuyas citas terminaron de cargar (la voz espera a que cubra el día pedido). */
    const [loadedRange, setLoadedRange] = React.useState<{ start: Date; end: Date } | null>(null);
    // Comandos de voz sobre el formulario: día y hora nuevos al reprogramar, "Guardar" y si está guardando.
    const [voiceRescheduleTo, setVoiceRescheduleTo] = React.useState<{ date: string; time: string } | null>(null);
    const [voiceSubmitSignal, setVoiceSubmitSignal] = React.useState(0);
    const [isDialogSaving, setIsDialogSaving] = React.useState(false);
    const [voiceFormPatch, setVoiceFormPatch] = React.useState<AppointmentFormVoicePatch | null>(null);
    // Lo que tiene el formulario modal abierto (la voz lo lee para agregar sin pisar).
    const voiceFormSnapshotRef = React.useRef<AppointmentFormVoiceSnapshot | null>(null);
    const handleVoiceFormSnapshot = React.useCallback((snapshot: AppointmentFormVoiceSnapshot) => { voiceFormSnapshotRef.current = snapshot; }, []);
    // Exportar agenda y engranaje manejados por voz.
    const [exportVoiceControl, setExportVoiceControl] = React.useState<(CalendarVoiceExportControl & { seq: number }) | null>(null);
    const [exportVoiceStatus, setExportVoiceStatus] = React.useState<CalendarVoiceExportStatus | null>(null);
    const [isSettingsPopoverOpen, setIsSettingsPopoverOpen] = React.useState(false);
    // «Nuevo tratamiento» por voz: el mismo diálogo rápido que el perfil del paciente.
    const [voiceTreatmentPatient, setVoiceTreatmentPatient] = React.useState<UserType | null>(null);
    const [checkCalendarAvailability, setCheckCalendarAvailability] = React.useState(false);
    const [checkDoctorAvailability, setCheckDoctorAvailability] = React.useState(false);

    const [editingAppointment, setEditingAppointment] = React.useState<Appointment | null>(null);
    const [isReschedulingMode, setIsReschedulingMode] = React.useState(false);
    const [deletingAppointment, setDeletingAppointment] = React.useState<Appointment | null>(null);
    const [isDeleteAlertOpen, setIsDeleteAlertOpen] = React.useState(false);
    // Soft-delete (status → 'deleted') target for the right-click menu confirmation.
    const [softDeleteTarget, setSoftDeleteTarget] = React.useState<Appointment | null>(null);

    const [selectedAppointment, setSelectedAppointment] = React.useState<Appointment | null>(null);
    const [isDetailViewOpen, setIsDetailViewOpen] = React.useState(false);
    // Ventana flotante de detalle (modo custom): la cita y el rect de su card, para
    // anclarla. En el modo normal el clic simple sigue abriendo el panel lateral.
    // En móvil no hay rect: la ficha se abre como sheet inferior, no anclada a la card.
    const [quickView, setQuickView] = React.useState<{ appointment: Appointment; anchorRect?: DOMRect } | null>(null);
    // Cita cuyo historial de auditoría se está viendo en el sheet dedicado — se abre
    // desde el botón de historial de la ventana flotante (modo custom).
    const [historyAppointment, setHistoryAppointment] = React.useState<Appointment | null>(null);
    const [reminderQuickView, setReminderQuickView] = React.useState<{ reminder: CalendarReminder; anchorRect?: DOMRect } | null>(null);
    // Versión viva de la cita del sheet de móvil: tras cambiar estado, doctor o color
    // desde el propio sheet, la ficha muestra el dato nuevo sin reabrirse.
    const liveQuickViewAppointment = quickView
        ? (appointments.find((a) => a.id === quickView.appointment.id) ?? quickView.appointment)
        : null;
    const liveReminderQuickView = reminderQuickView?.reminder ?? null;
    const [selectedReminder, setSelectedReminder] = React.useState<CalendarReminder | null>(null);
    const [isReminderPanelOpen, setIsReminderPanelOpen] = React.useState(false);
    const [isReminderFormOpen, setIsReminderFormOpen] = React.useState(false);
    const [editingReminder, setEditingReminder] = React.useState<CalendarReminder | null>(null);
    const [reminderInitialDate, setReminderInitialDate] = React.useState<Date | null>(null);
    const [reminderInitialType, setReminderInitialType] = React.useState<CalendarItemType>('reminder');
    const [reminderInitialCalendarId, setReminderInitialCalendarId] = React.useState<string | null>(null);
    // Editar o borrar algo de una serie pregunta primero a qué alcanza. El alcance
    // elegido viaja con el guardado: el backend decide si toca una fila o la serie.
    const [scopePrompt, setScopePrompt] = React.useState<{ action: 'edit' | 'delete'; reminder: CalendarReminder } | null>(null);
    const [pendingScope, setPendingScope] = React.useState<CalendarItemScope>('occurrence');

    const [selectedDoctorIds, setSelectedDoctorIds] = React.useState<string[]>([]);
    const [groupBy, setGroupBy] = React.useState<CalendarGroupBy>('none');
    const [currentView, setCurrentView] = React.useState<CalendarView>('month');

    // ── Buscar cita — búsqueda global por texto (título de la cita / datos del
    //    paciente). Pega a `/appointments/search`; los resultados van a un panel
    //    lateral y al elegir uno el calendario salta a esa fecha y abre el detalle.
    const [searchActive, setSearchActive] = React.useState(false);
    // Solo en mobile: al elegir un resultado el panel se colapsa (se oculta pero la
    // búsqueda sigue activa) y aparece un chip flotante para reabrirlo o cerrarlo,
    // así se puede ver la cita marcada en la grilla. En desktop nunca se pone true.
    const [searchCollapsed, setSearchCollapsed] = React.useState(false);
    const [searchQuery, setSearchQuery] = React.useState('');
    // Calendarios a los que se acota la búsqueda. Vacío = todos.
    const [searchCalendarIds, setSearchCalendarIds] = React.useState<string[]>([]);
    const [searchResults, setSearchResults] = React.useState<Appointment[]>([]);
    const [isSearching, setIsSearching] = React.useState(false);
    const [searchHasSearched, setSearchHasSearched] = React.useState(false);
    // La última búsqueda falló: el panel muestra error + Reintentar en vez de "sin resultados".
    const [searchError, setSearchError] = React.useState(false);
    // Cambia para volver a disparar la búsqueda actual desde "Reintentar".
    const [searchRetryNonce, setSearchRetryNonce] = React.useState(0);
    const [selectedSearchId, setSelectedSearchId] = React.useState<string | null>(null);
    const [searchFocusDate, setSearchFocusDate] = React.useState<Date | null>(null);
    // Cita a resaltar en la grilla al elegir un resultado. El nonce re-dispara el
    // halo aunque se vuelva a elegir la misma cita.
    const [focusedEvent, setFocusedEvent] = React.useState<{ id: string; nonce: number } | null>(null);
    const searchReqIdRef = React.useRef(0);
    /** Cancela la espera "aparezca la card + termine el scroll" de `openCustomQuickViewForResult`
     *  cuando se elige otro resultado antes de que la anterior termine. */
    const pendingQuickViewCancelRef = React.useRef<(() => void) | null>(null);

    /** Limpia todo el estado de la búsqueda (resultados, filtros, cita resaltada). */
    const resetSearchState = React.useCallback(() => {
        setSearchQuery('');
        setSearchCalendarIds([]);
        setSearchResults([]);
        setSearchHasSearched(false);
        setSearchError(false);
        setSelectedSearchId(null);
        setFocusedEvent(null);
        setSearchCollapsed(false);
    }, []);

    // ── "Huecos" — free-slot finder ──────────────────────────────────────────
    const [gapsActive, setGapsActive] = React.useState(false);
    const [selectedGap, setSelectedGap] = React.useState<Gap | null>(null);
    const [clinicSchedules, setClinicSchedules] = React.useState<ClinicSchedule[]>([]);

    // ── Out-of-office blocking (schedules + exceptions), toggled in settings ──
    const [blockUnavailable, setBlockUnavailable] = React.useState(false);
    const [clinicExceptions, setClinicExceptions] = React.useState<ClinicException[]>([]);

    // Authoritative calendar settings (single source of truth). Fed to the
    // settings forms so they don't independently re-fetch and clobber live
    // toggles (e.g. block_unavailable) when they remount on view/layout changes.
    const [calendarSettings, setCalendarSettings] = React.useState<CalendarSettings | null>(null);

    // ── Bulk selection mode ──────────────────────────────────────────────────
    const [isBulkMode, setIsBulkMode] = React.useState(false);
    const [bulkSelectedIds, setBulkSelectedIds] = React.useState<Set<string>>(new Set());
    const [bulkDatePreset, setBulkDatePreset] = React.useState<AppointmentDatePreset>('today');
    const [bulkDoctorIds, setBulkDoctorIds] = React.useState<string[]>([]);
    const [bulkCalendarIds, setBulkCalendarIds] = React.useState<string[]>([]);
    const [bulkStatuses, setBulkStatuses] = React.useState<AppointmentStatus[]>([]);
    const [isBulkLoading, setIsBulkLoading] = React.useState(false);
    const [isReassignDialogOpen, setIsReassignDialogOpen] = React.useState(false);
    const [isReassignLoading, setIsReassignLoading] = React.useState(false);
    const prevViewRef = React.useRef<CalendarView>('month');
    const [hourSlotHeight, setHourSlotHeight] = React.useState<number>(HOUR_SLOT_HEIGHT);
    const [slotDuration, setSlotDuration] = React.useState<number>(DEFAULT_SLOT_DURATION);
    // Duración de partida de una cita nueva: el paso de la rejilla, no el slot. Con
    // slots de 5 min (que solo afinan el arrastre) una cita nueva arranca en 15, no
    // en una tarjeta de 5 min sin tirador para estirarla.
    const newAppointmentMinutes = gridStepMinutes(slotDuration);
    const [eventLabelFormat, setEventLabelFormat] = React.useState<string>(DEFAULT_EVENT_LABEL_FORMAT);
    const [colorByStatus, setColorByStatus] = React.useState<boolean>(DEFAULT_COLOR_BY_STATUS);
    const [defaultSede, setDefaultSede] = React.useState<string>('');
    // Matriz general (sin argumento) + mapa por calendario del store: cada cita
    // resuelve su propia matriz según su consultorio (`matchedCalendar.id`) más
    // abajo, en vez de usar siempre la general — antes ningún override de
    // calendario se veía en el calendario de citas por este motivo.
    const { matrix: statusDisplayMatrix } = useAppointmentStatusDisplay();
    const statusDisplayByCalendar = useCalendarStatusDisplayStore((s) => s.byCalendar);
    // Niveles de la cadena de color que cuentan (general + override por calendario).
    // Cambiar la función invalida `loadAppointments`, así que la agenda se repinta sola.
    const generalColorSources = useCalendarColorSourceStore((s) => s.general);
    const colorSourcesByCalendar = useCalendarColorSourceStore((s) => s.byCalendar);
    const colorSourcesFor = React.useCallback(
        (calendarId: string) => resolveColorSources(generalColorSources, colorSourcesByCalendar, calendarId),
        [generalColorSources, colorSourcesByCalendar],
    );

    // ── Calendar display mode (invoke | custom) ──────────────────────────────
    // In 'custom' mode a single agenda is shown at a time, chosen from the
    // "Agendas" side panel.
    const [calendarMode, setCalendarMode] = React.useState<string>(DEFAULT_CALENDAR_MODE);
    const [personalizedCalendarId, setPersonalizedCalendarId] = React.useState<string | null>(null);
    // Última agenda mirada, recordada por navegador igual que el zoom y el panel fijo.
    // Se lee una sola vez en el arranque y entra como preferencia, no como valor
    // final: si esa agenda ya no está entre las visibles se cae a la primera, como
    // hacía antes. El estado sigue arrancando en null para que el render del
    // servidor y el primero del cliente coincidan.
    const [restoredPersonalizedId] = React.useState<string | null>(() => {
        if (typeof window === 'undefined') return null;
        try { return window.localStorage.getItem(PERSONALIZED_CALENDAR_KEY); } catch { return null; }
    });
    const [agendasPanelOpen, setAgendasPanelOpen] = React.useState(false);
    // Panel de agendas fijo: elegir una agenda no lo cierra. Se recuerda por navegador,
    // igual que el zoom y la columna de horas del calendario.
    const [agendasPanelPinned, setAgendasPanelPinned] = React.useState(false);
    React.useEffect(() => {
        try {
            setAgendasPanelPinned(window.localStorage.getItem(AGENDAS_PANEL_PINNED_KEY) === 'true');
        } catch { /* localStorage bloqueado: queda sin fijar */ }
    }, []);
    const handleToggleAgendasPinned = React.useCallback(() => {
        setAgendasPanelPinned((prev) => {
            const next = !prev;
            try { window.localStorage.setItem(AGENDAS_PANEL_PINNED_KEY, String(next)); } catch { /* ignore */ }
            return next;
        });
    }, []);
    const isCustomMode = calendarMode === 'custom';
    // `resolvedTheme` es 'dark' solo con el tema Oscuro; decide el tono del teñido de la vista.
    const { resolvedTheme } = useTheme();
    const firstVisibleCalendarId = React.useMemo(
        () => calendars.find((calendar) => selectedCalendarIds.includes(calendar.id))?.id ?? null,
        [calendars, selectedCalendarIds],
    );
    // Agenda que el usuario está viendo: en modo personalizado es la única
    // visible, en el resto la primera de las seleccionadas. Es la que el
    // diálogo de exportación preselecciona.
    const activeCalendarId = React.useMemo(
        () => (isCustomMode ? personalizedCalendarId : null) ?? firstVisibleCalendarId,
        [isCustomMode, personalizedCalendarId, firstVisibleCalendarId],
    );
    // Agendas cuyas citas se piden al backend. En modo personalizado sólo se ve
    // una agenda a la vez, así que se trae únicamente esa (menos payload en cada
    // reload / refresco silencioso); en el resto de modos la grilla pinta varias
    // columnas, así que se piden todas las seleccionadas.
    const fetchCalendarIds = React.useMemo(
        () => (isCustomMode && activeCalendarId ? [activeCalendarId] : selectedCalendarIds),
        [isCustomMode, activeCalendarId, selectedCalendarIds],
    );
    // Resaltado de la vista con el color del calendario que se está viendo, para
    // distinguir de un vistazo entre sedes (un calendario por sede). Se configura en
    // Configuración → Colores de calendario (general u override por calendario). Solo
    // aplica con un único calendario visible: con varios no hay una sede/color que mostrar.
    const calendarHighlight = React.useMemo(() => {
        const visibleIds = isCustomMode && activeCalendarId ? [activeCalendarId] : selectedCalendarIds;
        if (visibleIds.length !== 1) return null;
        const { highlight } = resolveColorSources(generalColorSources, colorSourcesByCalendar, visibleIds[0]);
        if (highlight === 'off') return null;
        const calendar = calendars.find((c) => c.id === visibleIds[0]);
        if (!calendar?.color || isWhiteColor(calendar.color)) return null;
        return {
            mode: highlight,
            color: calendar.color,
            textColor: getReadableTextColor(calendar.color),
            label: calendar.sede_name || calendar.name,
            // Modo "toda la vista": superficies teñidas con el color del calendario. Se
            // redefinen sobre el contenedor, así que la barra de navegación (fuera de él),
            // los diálogos y los popovers (portados al body) conservan el tema normal.
            tintVars: highlight === 'full' ? buildCalendarTintVars(calendar.color, resolvedTheme === 'dark') : null,
            // Fondo del layout (detrás de todo): un poco más oscuro que el color del calendario.
            // El marco que rodea a la vista conserva el color original, así los dos se distinguen.
            backdropColor: darkenColor(calendar.color, 0.7),
        };
    }, [isCustomMode, activeCalendarId, selectedCalendarIds, generalColorSources, colorSourcesByCalendar, calendars, resolvedTheme]);
    // En "toda la vista" el fondo del layout (el de PrivateRoute, fuera de esta página) también
    // toma el color del calendario: se publica como `--page-tint` en <html> y se retira al
    // salir del modo o de la página. La barra de navegación tiene su propio fondo y no cambia.
    const pageTint = calendarHighlight?.tintVars ? calendarHighlight.backdropColor : null;
    React.useEffect(() => {
        if (!pageTint) return;
        const root = document.documentElement;
        root.style.setProperty('--page-tint', pageTint);
        return () => { root.style.removeProperty('--page-tint'); };
    }, [pageTint]);
    // Refresco en vivo: cuando otro usuario crea/edita/reprograma/reasigna/cambia
    // color/cancela una cita, el backend publica `calendar_changed` con la fila de
    // la cita y este hook lo reemite como `clinic:calendar:patch` (lote de filas).
    // El efecto de más abajo lo aplica como patch quirúrgico sobre `appointments`
    // en vez de recargar todo el rango visible.
    useCalendarLiveRefresh(fetchCalendarIds);
    // Calendarios del "Exportar agenda a Excel", con su sede (el formato extendido
    // los agrupa por sede y la escribe en una columna). Mismo nombre de sede que
    // el panel de agendas: el de la lista de sedes y, si no está, el del calendario.
    const exportableCalendars = React.useMemo(
        () => calendars
            .filter((c) => c.is_active !== false)
            .map((c) => ({
                id: c.id,
                name: c.name,
                sedeId: c.sede_id || undefined,
                sedeName: c.sede_id ? (sedes.find((s) => s.id === c.sede_id)?.name || c.sede_name || undefined) : undefined,
            })),
        [calendars, sedes],
    );
    // Calendarios ofrecidos en el filtro del buscador de citas (incluye color).
    const searchPanelCalendars = React.useMemo(
        () => calendars
            .filter((c) => c.is_active !== false)
            .map((c) => ({ id: c.id, name: c.name, color: c.color })),
        [calendars],
    );
    // Zoom is controlled here in custom mode (a dropdown replaces the floating slider).
    // Persisted in the same localStorage key the Calendar uses internally.
    const [calendarZoom, setCalendarZoom] = React.useState<number>(0.9);
    React.useEffect(() => {
        const saved = typeof window !== 'undefined' ? window.localStorage.getItem('calendar-zoom') : null;
        if (saved) {
            const v = parseFloat(saved);
            if (!Number.isNaN(v) && v >= 0.3 && v <= 2.5) setCalendarZoom(v);
        }
    }, []);
    const applyCalendarZoom = React.useCallback((v: number) => {
        const clamped = Math.min(2.5, Math.max(0.3, Math.round(v * 10) / 10));
        setCalendarZoom(clamped);
        try { window.localStorage.setItem('calendar-zoom', String(clamped)); } catch { /* ignore */ }
    }, []);
    // Ctrl/Cmd +/- zoom shortcuts (custom mode, time-grid views only). Ctrl 0 resets.
    React.useEffect(() => {
        if (calendarMode !== 'custom') return;
        const isTimeGrid = ['day', '2-day', '3-day', '4-day', '5-day', '6-day', 'week'].includes(currentView);
        if (!isTimeGrid) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (!(e.ctrlKey || e.metaKey)) return;
            if (e.key === '+' || e.key === '=') {
                e.preventDefault();
                applyCalendarZoom(calendarZoom + 0.1);
            } else if (e.key === '-' || e.key === '_') {
                e.preventDefault();
                applyCalendarZoom(calendarZoom - 0.1);
            } else if (e.key === '0') {
                e.preventDefault();
                applyCalendarZoom(1);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [calendarMode, currentView, calendarZoom, applyCalendarZoom]);
    // Ctrl/Cmd B toggles the Agendas side panel (custom mode only).
    React.useEffect(() => {
        if (calendarMode !== 'custom') return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'b') return;
            const el = e.target as HTMLElement | null;
            if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
            e.preventDefault();
            setAgendasPanelOpen((o) => !o);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [calendarMode]);

    const tBulk = useTranslations('AppointmentsPage.bulk');

    const getBulkDateRange = (preset: AppointmentDatePreset) => {
        const today = new Date();
        if (preset === 'today') return { date_from: format(today, 'yyyy-MM-dd'), date_to: format(today, 'yyyy-MM-dd') };
        if (preset === 'this_week') return { date_from: format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd'), date_to: format(endOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd') };
        return { date_from: format(startOfMonth(today), 'yyyy-MM-dd'), date_to: format(endOfMonth(today), 'yyyy-MM-dd') };
    };

    const handleToggleBulkMode = React.useCallback(() => {
        setIsBulkMode((prev) => {
            if (!prev) {
                setGapsActive(false); // gaps and bulk modes are mutually exclusive
                setSelectedGap(null);
                setSearchActive(false); // idem con Buscar cita
                resetSearchState();
                skipNextBulkFilterRef.current = true; // entering — skip auto-trigger
                prevViewRef.current = currentView;
                setCurrentView('schedule');
            } else {
                setCurrentView(prevViewRef.current);
            }
            return !prev;
        });
        setBulkSelectedIds(new Set());
        setBulkDoctorIds([]);
        setBulkCalendarIds([]);
        setBulkStatuses([]);
        setBulkDatePreset('today');
    }, [currentView, resetSearchState]);

    const handleApplyBulkFilter = React.useCallback(async () => {
        setIsBulkLoading(true);
        try {
            const dateRange = getBulkDateRange(bulkDatePreset);
            const params: AppointmentBulkFilterParams = { ...dateRange };
            if (bulkDoctorIds.length > 0) params.doctor_ids = bulkDoctorIds;
            if (bulkCalendarIds.length > 0) params.calendar_source_ids = bulkCalendarIds;
            if (bulkStatuses.length > 0) params.statuses = bulkStatuses;
            const response = await api.post(API_ROUTES.APPOINTMENTS_FILTER_IDS, params, undefined, undefined, {
                timeoutMs: REQUEST_TIMEOUT_MS.mutation,
            });
            const ids: string[] = (response?.ids ?? []).map(String);
            setBulkSelectedIds(new Set(ids));
            toast({ title: tBulk('filterResult', { count: ids.length }) });
        } catch (error) {
            toast({ variant: 'destructive', title: tBulk('filterError'), description: describeError(error, tCommon('genericError')) });
        } finally {
            setIsBulkLoading(false);
        }
    }, [bulkDatePreset, bulkDoctorIds, bulkCalendarIds, bulkStatuses, tBulk, describeError, tCommon, toast]);

    const handleToggleAppointmentSelect = React.useCallback((id: string) => {
        setBulkSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    }, []);

    const handleBulkReassign = React.useCallback(async (doctorId: string, doctorName: string, doctorEmail?: string) => {
        setIsReassignLoading(true);
        try {
            const response = await api.post(API_ROUTES.APPOINTMENTS_BULK_REASSIGN_DOCTOR, {
                appointment_ids: Array.from(bulkSelectedIds),
                doctor_id: doctorId,
                doctor_name: doctorName,
                doctor_email: doctorEmail,
            }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.longRunning });
            const updated: number = response?.updated ?? 0;
            const failed: number = response?.failed ?? 0;
            if (failed > 0) {
                toast({ title: tBulk('reassignPartial', { updated, failed }) });
            } else {
                toast({ title: tBulk('reassignSuccess', { count: updated }) });
            }
            setIsReassignDialogOpen(false);
            setIsBulkMode(false);
            setCurrentView(prevViewRef.current);
            setBulkSelectedIds(new Set());
            setBulkDoctorIds([]);
            setBulkCalendarIds([]);
            setBulkStatuses([]);
            setBulkDatePreset('today');
            refreshCalendarDataRef.current();
        } catch (error) {
            toast({ variant: 'destructive', title: tBulk('reassignError'), description: describeError(error, tCommon('genericError')) });
        } finally {
            setIsReassignLoading(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [bulkSelectedIds, tBulk]);

    const BULK_SELECTABLE_STATUSES: AppointmentStatus[] = ['scheduled', 'confirmed', 'pending', 'arrived', 'no_show'];

    const handleSelectAllVisible = React.useCallback((checked: boolean) => {
        if (checked) {
            const ids = appointments
                .filter(a => !['completed', 'cancelled', 'in_progress'].includes(a.status))
                .map(a => a.id);
            setBulkSelectedIds(new Set(ids));
        } else {
            setBulkSelectedIds(new Set());
        }
    }, [appointments]);

    const handleSelectBulkDoctor = React.useCallback((id: string, checked: boolean) => {
        setBulkDoctorIds((prev) => checked ? [...prev, id] : prev.filter((x) => x !== id));
    }, []);

    const handleSelectBulkCalendar = React.useCallback((id: string, checked: boolean) => {
        setBulkCalendarIds((prev) => checked ? [...prev, id] : prev.filter((x) => x !== id));
    }, []);

    const handleToggleBulkStatus = React.useCallback((status: AppointmentStatus, checked: boolean) => {
        setBulkStatuses((prev) => checked ? [...prev, status] : prev.filter((s) => s !== status));
    }, []);

    // Auto-apply bulk filter when filter values change — but NOT on programmatic resets
    // (entering/exiting bulk mode or clearing selection).
    const isBulkModeRef = React.useRef(isBulkMode);
    React.useEffect(() => { isBulkModeRef.current = isBulkMode; }, [isBulkMode]);
    const skipNextBulkFilterRef = React.useRef(false);
    const bulkFilterMountRef = React.useRef(true);
    React.useEffect(() => {
        if (bulkFilterMountRef.current) { bulkFilterMountRef.current = false; return; }
        if (!isBulkModeRef.current) return;
        if (skipNextBulkFilterRef.current) { skipNextBulkFilterRef.current = false; return; }
        handleApplyBulkFilter();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [bulkDoctorIds, bulkCalendarIds, bulkDatePreset]);

    // Compact mode: collapse filter/action buttons to icons when the viewport is narrow.
    // Threshold 980px: sidebar (~70px) + toolbar full-label content (~900px) = ~970px needed.
    const bulkToolbarRef = React.useRef<HTMLDivElement>(null);
    const [isBulkToolbarCompact, setIsBulkToolbarCompact] = React.useState(false);
    React.useEffect(() => {
        const check = () => setIsBulkToolbarCompact(window.innerWidth < 980);
        check();
        window.addEventListener('resize', check);
        return () => window.removeEventListener('resize', check);
    }, []);

    // Desktop header responsiveness: instead of wrapping action buttons to a second row
    // when space is tight, collapse them to icon-only — secondary buttons (Buscar huecos /
    // Operaciones en Lotes) first, then primary (Crear / Ver / Zoom). Level 0 = full labels,
    // 1 = secondary icons, 2 = all icons.
    //
    // The decision is DETERMINISTIC: the action cluster is flex-1 + overflow-hidden, so its
    // scrollWidth is the true content width at the current level regardless of how much space
    // it was allocated, and its clientWidth is the space actually available. We record each
    // level's content width as we observe it, then pick the target level directly.
    //
    // The cluster node arrives via a CALLBACK REF held in state — never located with
    // querySelector from an effect: the desktop header can mount a commit AFTER this page's
    // breakpoint flips to desktop (page and Calendar hold separate useCalendarBreakpoint
    // states), so an effect keyed on isDesktop could run while the node doesn't exist yet
    // and never retry — which left the header permanently clipped after a tablet→desktop
    // resize. With the node in state, its mount/unmount re-runs the observer effect itself.
    const isDesktop = breakpoint === 'desktop';
    const [headerActionsEl, setHeaderActionsEl] = React.useState<HTMLDivElement | null>(null);
    const [headerCollapseLevel, setHeaderCollapseLevel] = React.useState(0);
    const levelContentWidthRef = React.useRef<Record<number, number>>({});

    // `measure` compares the action cluster's content width (scrollWidth — accurate because
    // its children are flex-shrink:0, so they keep their natural width) against the space
    // allocated to it (clientWidth), and steps the collapse level one tier at a time. We keep
    // it in a ref so the ResizeObserver can stay persistent across level changes, and refresh
    // it (plus re-measure) after EVERY commit: a render can change the cluster's content
    // width (level step, mode switch, data-driven buttons) without resizing the cluster
    // itself, which a ResizeObserver would never report.
    const measureHeaderRef = React.useRef<() => void>(() => {});
    React.useEffect(() => {
        measureHeaderRef.current = () => {
            if (!isDesktop || isBulkMode || !headerActionsEl) return;
            const available = headerActionsEl.clientWidth;   // space allocated to the action cluster
            const needed = headerActionsEl.scrollWidth;      // content width at the CURRENT (committed) level
            levelContentWidthRef.current[headerCollapseLevel] = needed;
            let target = headerCollapseLevel;
            if (needed - available > 1 && headerCollapseLevel < 2) {
                target = headerCollapseLevel + 1;                 // doesn't fit → more icons
            } else if (headerCollapseLevel > 0) {
                // Fits → expand only if the next-lower (more labels) tier is known to fit with an
                // 8px margin, so it doesn't flip-flop right at the boundary.
                const lowerNeeded = levelContentWidthRef.current[headerCollapseLevel - 1];
                if (lowerNeeded !== undefined && lowerNeeded + 8 <= available) {
                    target = headerCollapseLevel - 1;
                }
            }
            if (target !== headerCollapseLevel) setHeaderCollapseLevel(target);
        };
        measureHeaderRef.current();
    });

    // Custom mode adds Ver/Zoom, so per-level content widths differ — drop the cache on change.
    React.useEffect(() => { levelContentWidthRef.current = {}; }, [calendarMode]);
    // Force level 0 whenever the desktop header isn't in use (mobile/tablet or bulk mode).
    React.useEffect(() => {
        if (!isDesktop || isBulkMode) setHeaderCollapseLevel((prev) => (prev === 0 ? prev : 0));
    }, [isDesktop, isBulkMode]);
    // ResizeObserver on the action cluster — re-attached only when the node itself changes.
    // The callback is deferred to requestAnimationFrame (and coalesced) so the measurement
    // never runs synchronously inside ResizeObserver delivery — that synchronous setState is
    // what produced the "ResizeObserver loop" errors and the resize-thrashing.
    React.useEffect(() => {
        if (!headerActionsEl || !isDesktop || isBulkMode || typeof ResizeObserver === 'undefined') return;
        let raf = 0;
        const schedule = () => {
            if (raf) return;
            raf = requestAnimationFrame(() => { raf = 0; measureHeaderRef.current(); });
        };
        const observer = new ResizeObserver(schedule);
        observer.observe(headerActionsEl);
        // Web fonts can widen labels after first paint without resizing the row.
        if (typeof document !== 'undefined' && document.fonts?.ready) {
            document.fonts.ready.then(schedule).catch(() => {});
        }
        return () => { if (raf) cancelAnimationFrame(raf); observer.disconnect(); };
    }, [headerActionsEl, isDesktop, isBulkMode]);
    // Icon-only flags: mobile always collapses; desktop collapses progressively by overflow.
    const secondaryIconOnly = isMobile || (isDesktop && headerCollapseLevel >= 1);
    const primaryIconOnly = isMobile || (isDesktop && headerCollapseLevel >= 2);
    // On desktop the Ver/Zoom dropdowns collapse to icons together with the primary tier.
    const compactPrimaryActions = isDesktop && headerCollapseLevel >= 2;

    const handleSettingsChange = React.useCallback((settings: CalendarSettings) => {
        setCalendarSettings(settings);
        const mappedView = SETTINGS_VIEW_MAP[settings.default_view] || 'month';
        setCurrentView(mappedView);
        setGroupBy(settings.grouped_by as CalendarGroupBy);
        setCheckCalendarAvailability(settings.check_availability);
        setCheckDoctorAvailability(settings.filter_doctors_by_service);
        setBlockUnavailable(settings.block_unavailable ?? false);
        setHourSlotHeight(settings.hour_height ?? HOUR_SLOT_HEIGHT);
        setSlotDuration(settings.slot_duration ?? DEFAULT_SLOT_DURATION);
        setEventLabelFormat(settings.event_label_format ?? DEFAULT_EVENT_LABEL_FORMAT);
        setColorByStatus(settings.color_by_status ?? DEFAULT_COLOR_BY_STATUS);
        setDefaultSede(settings.default_sede ?? '');
        setCalendarMode(settings.mode ?? DEFAULT_CALENDAR_MODE);
    }, []);

    const handleSettingsEditorChange = React.useCallback((settings: CalendarSettings) => {
        setCalendarSettings(settings);
        // The settings popover is now the single source for view and grouping —
        // apply both live so the calendar updates as the user changes them.
        setCurrentView(SETTINGS_VIEW_MAP[settings.default_view] || 'month');
        setInlineDraft(null);
        const nextGroupBy = settings.grouped_by as CalendarGroupBy;
        setGroupBy(nextGroupBy);
        // When switching to doctor grouping with nothing selected, show all doctors
        // so the columns are immediately visible.
        if (nextGroupBy === 'doctor') {
            setSelectedDoctorIds((prev) => (prev.length === 0 ? doctors.map((d) => d.id) : prev));
        }
        setCheckCalendarAvailability(settings.check_availability);
        setCheckDoctorAvailability(settings.filter_doctors_by_service);
        setBlockUnavailable(settings.block_unavailable ?? false);
        setHourSlotHeight(settings.hour_height ?? HOUR_SLOT_HEIGHT);
        setSlotDuration(settings.slot_duration ?? DEFAULT_SLOT_DURATION);
        setEventLabelFormat(settings.event_label_format ?? DEFAULT_EVENT_LABEL_FORMAT);
        setColorByStatus(settings.color_by_status ?? DEFAULT_COLOR_BY_STATUS);
        setDefaultSede(settings.default_sede ?? '');
        setCalendarMode(settings.mode ?? DEFAULT_CALENDAR_MODE);
    }, [doctors]);

    // Tracks the last applied default sede so the effect below only re-scopes the
    // calendars when the sede actually changes (preserving manual selections).
    const prevSedeRef = React.useRef<string>('');
    React.useEffect(() => {
        if (calendars.length === 0) return;
        if (prevSedeRef.current === defaultSede) return;
        prevSedeRef.current = defaultSede;
        const ids = (defaultSede
            ? calendars.filter(c => String(c.sede_id) === String(defaultSede))
            : calendars
        ).map(c => c.id).filter(Boolean);
        setSelectedCalendarIds(ids);
    }, [defaultSede, calendars]);

    // Clinic Session Dialog state
    const [isClinicSessionOpen, setIsClinicSessionOpen] = React.useState(false);
    const [clinicSessionAppointment, setClinicSessionAppointment] = React.useState<Appointment | null>(null);
    const [linkedSession, setLinkedSession] = React.useState<PatientSession | null>(null);
    // Tracks which appointments already have a clinic session (for the context-menu label).
    const [sessionExistsMap, setSessionExistsMap] = React.useState<Record<string, boolean>>({});
    const [isLoadingLinkedSession, setIsLoadingLinkedSession] = React.useState(false);
    const [quoteItems, setQuoteItems] = React.useState<QuoteItem[]>([]);
    const [quoteOrder, setQuoteOrder] = React.useState<Order | null>(null);
    const [quoteInvoices, setQuoteInvoices] = React.useState<Invoice[]>([]);
    const [isLoadingQuoteInfo, setIsLoadingQuoteInfo] = React.useState(false);
    const { createSession, updateSession, isSubmittingSession } = useClinicHistory();
    const eventClickAbortRef = React.useRef<AbortController | null>(null);
    const refreshCalendarDataRef = React.useRef<() => void>(() => undefined);
    /** Descarta respuestas de `loadAppointments` que llegan fuera de orden. */
    const loadAppointmentsRequestIdRef = React.useRef(0);






    const handleOpenChange = (open: boolean) => {
        setCreateOpen(open);
        if (!open) {
            setEditingAppointment(null);
            setIsReschedulingMode(false);
            setSlotInitialData(null);
            setScheduleNextData(null);
            setPendingScheduleNotifId(undefined);
            setScheduleNextResolvedServices(undefined);
            setVoiceRescheduleTo(null);
            setVoiceFormPatch(null);
        }
    };

    const handleNewAppointmentClick = () => {
        setEditingAppointment(null);
        setInlineDraft(null);
        // In custom mode, "Crear cita" opens the simplified inline card (the same
        // centered window used to edit/reschedule, regardless of the current view.
        if (isCustomMode) {
            const calId = personalizedCalendarId ?? firstVisibleCalendarId ?? null;
            const calendar = calId ? (calendars.find((c) => String(c.id) === String(calId)) ?? null) : null;
            // Con un solo doctor activo (doctor independiente) la cita sale con él elegido.
            const soleDoctor = getSoleDoctor(doctors);
            setInlineDraft(createInlineDraftState({
                date: new Date(),
                context: calId ? { groupBy: 'calendar', value: String(calId) } : undefined,
                durationMin: newAppointmentMinutes,
                patient: null,
                services: [],
                doctor: soleDoctor,
                calendar: calendar ?? findDoctorCalendar(soleDoctor, calendars),
                notes: '',
                summary: '',
            }));
            return;
        }
        setIsReschedulingMode(false);
        setSlotInitialData(null);
        setCreateOpen(true);
    };

    const handleNewReminderClick = () => {
        setEditingReminder(null);
        setReminderInitialDate(new Date());
        setReminderInitialType('reminder');
        setReminderInitialCalendarId(isCustomMode ? (personalizedCalendarId ?? selectedCalendarIds[0] ?? null) : null);
        setIsReminderFormOpen(true);
    };

    const handleNewNoteClick = () => {
        setEditingReminder(null);
        setReminderInitialDate(new Date());
        setReminderInitialType('note');
        setReminderInitialCalendarId(isCustomMode ? (personalizedCalendarId ?? selectedCalendarIds[0] ?? null) : null);
        setIsReminderFormOpen(true);
    };

    const [slotInitialData, setSlotInitialData] = React.useState<{
        date: string;
        time: string;
        summary?: string;
        doctor?: UserType | null;
        calendar?: CalendarType | null;
        /** Nueva cita por voz: paciente y servicios ya elegidos. */
        user?: UserType | null;
        services?: Service[];
    } | null>(null);

    const [scheduleNextData, setScheduleNextData] = React.useState<{
        patientId: string;
        patientName: string;
        date?: string;
        time?: string;
        doctorId?: string;
        doctorName?: string;
        services?: SessionPreloadedService[];
        quoteId?: string;
        calendarId?: string;
        notifId?: string;
    } | null>(null);

    // Shared slot preparation: stores the slot's initial data (date/time + doctor/calendar
    // from the grouping context) and remembers the clicked date for reminder creation.
    const prepareSlot = React.useCallback((date: Date, context?: { groupBy: 'doctor' | 'calendar' | 'sede'; value: string }) => {
        setEditingAppointment(null);
        const base: {
            date: string;
            time: string;
            doctor?: UserType | null;
            calendar?: CalendarType | null;
        } = {
            date: format(date, 'yyyy-MM-dd'),
            time: format(date, 'HH:mm'),
        };
        if (context?.groupBy === 'doctor') {
            const doctor = doctors.find(d => String(d.id) === String(context.value));
            if (doctor) base.doctor = doctor;
        } else if (context?.groupBy === 'calendar') {
            const calendar = calendars.find(c => String(c.id) === String(context.value));
            if (calendar) base.calendar = calendar;
        }
        setSlotInitialData(base);
    }, [doctors, calendars]);

    // ── In-canvas (inline) appointment creation ─────────────────────────────
    const [inlineDraft, setInlineDraft] = React.useState<InlineAppointmentDraftState | null>(null);
    const [isInlineDiscardConfirmOpen, setIsInlineDiscardConfirmOpen] = React.useState(false);
    const [inlineDebt, setInlineDebt] = React.useState<{ currency: string; amount: number }[]>([]);
    const [inlineCancelledCount, setInlineCancelledCount] = React.useState(0);
    // "New patient" full-form dialog opened from the inline draft's patient picker.
    const [inlineCreatePatient, setInlineCreatePatient] = React.useState<{ open: boolean; initialName: string }>({ open: false, initialName: '' });
    // Patient from that dialog (newly created or an existing record picked on a cédula/phone match).
    const applyPatientToInlineDraft = (patient: UserType) => {
        setInlineDraft((d) => {
            if (!d) return d;
            // Same default-doctor rule as picking an existing patient.
            const defaultDoctor = !d.doctor && patient.doctor_id
                ? doctors.find((doc) => String(doc.id) === String(patient.doctor_id)) ?? null
                : null;
            return { ...d, patient, ...(defaultDoctor ? { doctor: defaultDoctor } : {}) };
        });
    };
    // Backend availability check for the inline card (room + doctor over the whole
    // duration). Same setting and endpoint as the full appointment form; informative only.
    const inlineAvailability = useSlotAvailability(
        checkCalendarAvailability && inlineDraft && inlineDraft.calendar && !inlineDraft.editing?.imported_from_google
            ? {
                start: inlineDraft.date,
                end: addMinutes(inlineDraft.date, inlineDraft.durationMin || 30),
                doctorId: inlineDraft.doctor?.id ? String(inlineDraft.doctor.id) : undefined,
                calendarId: String(inlineDraft.calendar.id),
                patientId: inlineDraft.patient?.id ? String(inlineDraft.patient.id) : undefined,
                appointmentId: inlineDraft.editing?.id ? String(inlineDraft.editing.id) : undefined,
            }
            : null,
    );
    // Future-appointments confirmation for the quick inline-create flow.
    const [inlineFutureConfirm, setInlineFutureConfirm] = React.useState<{ appointments: FuturePatientAppointment[]; patientName: string } | null>(null);
    const skipInlineFutureCheckRef = React.useRef(false);

    // Load the inline-draft patient's debt + cancelled-appointment count to surface
    // them inline next to the patient.
    React.useEffect(() => {
        const patientId = inlineDraft?.patient?.id;
        if (!patientId) { setInlineDebt([]); setInlineCancelledCount(0); return; }
        let active = true;
        api.get(API_ROUTES.USER_FINANCIAL, { user_id: patientId })
            .then((raw: any) => {
                if (!active) return;
                const fin = Array.isArray(raw) ? raw[0] : raw;
                const byCurrency = fin?.financial_data ?? {};
                setInlineDebt(
                    Object.entries(byCurrency)
                        .map(([currency, d]: [string, any]) => ({ currency, amount: Number(d?.current_debt ?? 0) }))
                        .filter((d) => d.amount > 0),
                );
            })
            .catch(() => { if (active) setInlineDebt([]); });
        api.get(API_ROUTES.USER_CANCELLED_APPOINTMENTS_COUNT, { user_id: patientId })
            .then((raw: any) => {
                if (!active) return;
                const row = Array.isArray(raw) ? raw[0] : raw;
                setInlineCancelledCount(Number(row?.cancelled_count ?? row?.count ?? 0) || 0);
            })
            .catch(() => { if (active) setInlineCancelledCount(0); });
        return () => { active = false; };
    }, [inlineDraft?.patient?.id]);

    // True when "block out-of-office hours" is on and the given time falls inside a
    // non-working band for that specific day. Computed from the schedules directly
    // (not the visible `blockedRanges`) so it also validates dates in other weeks.
    // When a calendar is given, its sede's schedules are preferred. Used to block
    // save on create/edit/reschedule y para rechazar un drop en la rejilla.
    //
    // Con `end`, evalúa el RANGO completo por solape en vez del instante inicial:
    // una cita que empieza en horario válido y termina pasado el cierre está fuera
    // de horario igual. Sin `end` conserva la semántica puntual de siempre.
    const isDateTimeBlocked = React.useCallback((start: Date, calendarId?: string, end?: Date): boolean => {
        if (!blockUnavailable || !isValid(start) || clinicSchedules.length === 0) return false;
        // Clinic-wide schedules scoped to the default sede (matches the block overlay);
        // never over-filter to empty.
        let sched = defaultSede
            ? clinicSchedules.filter((s) => !s.sede_id || String(s.sede_id) === String(defaultSede))
            : clinicSchedules;
        if (sched.length === 0) sched = clinicSchedules;
        // Prefer the target calendar's sede schedules when a calendar is given.
        let sedeId = defaultSede ? String(defaultSede) : '';
        if (calendarId) {
            const cal = calendars.find((c) => String(c.id) === String(calendarId));
            if (cal?.sede_id) {
                sedeId = String(cal.sede_id);
                const scoped = clinicSchedules.filter((s) => !s.sede_id || String(s.sede_id) === sedeId);
                if (scoped.length > 0) sched = scoped;
            }
        }
        // Exceptions of that branch (an empty result is legitimate → no fallback).
        const exc = filterExceptionsForSede(clinicExceptions, sedeId || undefined);
        const startMin = start.getHours() * 60 + start.getMinutes();
        const ranges = computeBlockedRanges(start, sched, exc);
        if (!end || !isValid(end)) {
            return ranges.some((b) => startMin >= b.startMin && startMin < b.endMin);
        }
        // Un fin en otro día ya se sale del horario del día de inicio.
        const endMin = isSameDay(start, end)
            ? Math.max(startMin + 1, end.getHours() * 60 + end.getMinutes())
            : MINUTES_IN_DAY;
        return ranges.some((b) => startMin < b.endMin && endMin > b.startMin);
    }, [blockUnavailable, clinicSchedules, defaultSede, clinicExceptions, calendars]);

    const runSaveInlineDraft = React.useCallback(async () => {
        // Las citas importadas de Google llegan sin paciente y aun así se pueden
        // guardar; el resto sigue necesitando uno (la validación de más abajo avisa).
        if (!inlineDraft) return;
        try {
            const start = inlineDraft.date;
            const end = addMinutes(start, inlineDraft.durationMin || 30);
            const doctor = inlineDraft.doctor ?? undefined;
            const calendar = inlineDraft.calendar ?? undefined;
            const patient = inlineDraft.patient;
            const svcNames = inlineDraft.services.map((s) => s.name).join(', ');
            // Solo el color que el usuario eligió: el del calendario se hereda por la cadena, no se copia a la cita.
            const draftColor = inlineDraft.color;
            const editing = inlineDraft.editing ?? null;
            const isImported = editing?.imported_from_google === true;
            // En las citas importadas el summary es el título del evento y lo maneja el
            // usuario en el campo de la tarjeta: se guarda literal, sin regenerarlo.
            const importedSummary = isImported ? (inlineDraft.summary.trim() || editing!.summary) : null;
            // Sin paciente (solo posible en las importadas) el summary generado se
            // queda con los tratamientos; en la práctica no se usa, porque esas citas
            // siempre resuelven por `importedSummary`.
            const generatedSummary = patient
                ? (svcNames ? `${patient.name} - ${svcNames}` : patient.name)
                : svcNames;

            // A patient is always required, EXCEPT for appointments imported from Google
            // Calendar: those arrive with no patient assigned and must stay editable.
            if (!patient?.id && !isImported) {
                toast({ variant: 'destructive', title: tToasts('missingInfoTitle'), description: tToasts('patientRequired') });
                return;
            }

            // Block save when the chosen slot falls outside the calendar's working
            // hours (only when "block out-of-office hours" is enabled). Se valida el
            // rango completo y no solo el inicio: una cita que arranca 17:45 y termina
            // 18:15 con cierre a las 18:00 está fuera de horario igual.
            if (isDateTimeBlocked(start, calendar?.id ? String(calendar.id) : undefined, end)) {
                toast({ variant: 'destructive', title: tToasts('slotBlockedTitle'), description: tToasts('slotBlockedDescription') });
                return;
            }

            // When creating (not editing/rescheduling), warn if the patient already
            // has upcoming appointments booked, and let the user confirm first.
            if (!editing && !inlineDraft.rescheduling) {
                if (skipInlineFutureCheckRef.current) {
                    skipInlineFutureCheckRef.current = false;
                } else if (patient?.id) {
                    const future = await fetchFuturePatientAppointments(String(patient.id), calendars);
                    if (future.length > 0) {
                        setInlineFutureConfirm({ appointments: future, patientName: patient.name });
                        return;
                    }
                }
            }

            // Reschedule flow (custom mode): cancel the original + create a new
            // appointment via the reschedule endpoint, reusing the inline card.
            if (editing && inlineDraft.rescheduling) {
                const newId = await rescheduleAppointment(editing, {
                    patient_id: patient?.id || '',
                    patient_name: patient?.name || '',
                    patient_email: patient?.email || '',
                    patient_phone: patient?.phone_number || '',
                    doctor_id: doctor?.id || '',
                    doctor_name: doctor?.name || '',
                    doctor_email: doctor?.email || '',
                    calendar_source_id: calendar?.id ? String(calendar.id) : '',
                    summary: importedSummary ?? generatedSummary,
                    notes: inlineDraft.notes || '',
                    service_ids: inlineDraft.services.map((s) => s.id),
                    service_names: svcNames,
                    start: toLocalISOString(start),
                    end: toLocalISOString(end),
                    changed_by: user?.id ? String(user.id) : undefined,
                    status: 'deleted',
                });
                if (newId) {
                    setInlineDraft(null);
                    refreshCalendarDataRef.current();
                }
                return;
            }

            const payload: any = {
                mode: editing ? 'update' : 'create',
                start: toLocalISOString(start),
                end: toLocalISOString(end),
                doctor_id: doctor?.id || '',
                doctor_name: doctor?.name || '',
                doctor_email: doctor?.email || '',
                patient_id: patient?.id || '',
                patient_name: patient?.name || '',
                patient_email: patient?.email || '',
                patient_phone: patient?.phone_number || '',
                summary: importedSummary ?? generatedSummary,
                service_ids: inlineDraft.services.map((s) => s.id),
                service_names: svcNames,
                notes: inlineDraft.notes || '',
                calendar_source_id: calendar?.id ? String(calendar.id) : '',
                color: draftColor,
                quote_id: editing?.quote_id ?? inlineDraft.quoteId ?? null,
            };
            // Sin el dato (no se tocó y la cita no lo trajo) no se manda: el backend conserva el valor.
            if (inlineDraft.isWalkIn !== undefined) payload.is_walk_in = inlineDraft.isWalkIn;
            if (editing) {
                payload.appointment_id = editing.id;
                payload.google_event_id = editing.googleEventId;
                if (editing.calendar_source_id) payload.old_calendar_source_id = editing.calendar_source_id;
            }
            const response = await api.post(API_ROUTES.APPOINTMENTS_UPSERT, payload, undefined, undefined, {
                timeoutMs: REQUEST_TIMEOUT_MS.mutation,
            });
            const result = Array.isArray(response) ? response[0] : response;
            if (result?.error || (result?.code && result.code >= 400)) throw new Error(result?.message || 'Failed to save appointment');
            toast({ title: editing ? tToasts('appointmentUpdated') : tToasts('appointmentCreated') });
            // La notificación se marca solo tras el guardado exitoso (igual que
            // handleSaveSuccess para el dialog completo).
            if (inlineDraft.notifId) markSessionAction(inlineDraft.notifId, 'schedule');
            setInlineDraft(null);
            refreshCalendarDataRef.current();
        } catch (error) {
            // Tras un timeout la cita puede haberse guardado igual: se recarga la
            // grilla para reflejarlo antes de que el usuario reintente.
            if (isTimeoutError(error)) refreshCalendarDataRef.current();
            toast({ variant: 'destructive', title: tToasts('error'), description: describeError(error, tToasts('unexpectedError')) });
        }
    }, [inlineDraft, toast, tToasts, rescheduleAppointment, user?.id, calendars, isDateTimeBlocked, markSessionAction, describeError]);

    // Bloqueo síncrono del guardado inline: `run` ignora los clics que lleguen
    // mientras hay una petición en vuelo (doble clic = dos citas).
    const saveInlineDraft = useAsyncAction<[], void>(runSaveInlineDraft, { showErrorToast: false });
    const isSavingInline = saveInlineDraft.isPending;

    const isInlineDraftDirty = (
        inlineDraft
            ? getInlineDraftSignature(inlineDraft) !== inlineDraft.initialSignature
            : false
    );

    // `inline_draft_live_preview`: the inline card floats next to the appointment,
    // which is previewed live on the grid. Mobile keeps the centered card.
    const inlineDraftLivePreview = !!calendarSettings?.inline_draft_live_preview && !isMobile;
    const hasAnchoredInlineDraft = inlineDraftLivePreview && inlineDraft !== null;

    // Moves the open draft to another slot/column, keeping what was already filled
    // in. The clicked column's agenda/doctor replaces the draft's one.
    const moveInlineDraftTo = React.useCallback((date: Date, context?: { groupBy: 'doctor' | 'calendar' | 'sede'; value: string }) => {
        setInlineDraft((d) => {
            if (!d) return d;
            const next: InlineAppointmentDraftState = { ...d, date, context: context ?? d.context };
            if (context?.groupBy === 'calendar') {
                const calendar = calendars.find((c) => String(c.id) === String(context.value));
                if (calendar) next.calendar = calendar;
            } else if (context?.groupBy === 'doctor') {
                const doctor = doctors.find((doc) => String(doc.id) === String(context.value));
                if (doctor) next.doctor = doctor;
            }
            return next;
        });
    }, [calendars, doctors, setInlineDraft]);

    const closeInlineDraft = () => {
        setIsInlineDiscardConfirmOpen(false);
        setInlineDraft(null);
    };

    const requestInlineDraftClose = () => {
        if (!inlineDraft || isSavingInline) return;
        if (isInlineDraftDirty) {
            setIsInlineDiscardConfirmOpen(true);
            return;
        }
        closeInlineDraft();
    };

    // Duración del borrador inline al cambiar sus servicios: la suma de sus
    // duraciones (con la propia del doctor si la tiene). Sin servicios vuelve a la
    // duración de partida: la guardada al editar, la del slot al crear. Si los
    // servicios no tienen duración conocida se mantiene la actual.
    const getDurationForServices = (draft: InlineAppointmentDraftState, nextServices: Service[]): number => {
        if (nextServices.length === 0) {
            const startStr = draft.editing?.start?.dateTime;
            const endStr = draft.editing?.end?.dateTime;
            if (startStr && endStr) {
                const original = differenceInMinutes(parseISO(endStr.replace(/Z$/, '')), parseISO(startStr.replace(/Z$/, '')));
                if (Number.isFinite(original) && original > 0) return original;
            }
            return newAppointmentMinutes;
        }
        const doctorServices = draft.doctor?.id ? doctorServiceMap.get(String(draft.doctor.id)) : undefined;
        const total = sumServicesDuration(nextServices, doctorServices, services);
        return total > 0 ? total : draft.durationMin;
    };

    const renderInlineDraft = () => {
        if (!inlineDraft) return null;
        const overlap = inlineDraftOverlaps(inlineDraft, appointments);
        const isEditing = !!inlineDraft.editing;
        const isRescheduling = isEditing && !!inlineDraft.rescheduling;
        const accentColor = inlineDraftAccentColor(inlineDraft);
        return (
            <InlineAppointmentDraft
                variant={calendarMode === 'custom' ? 'custom' : 'default'}
                date={inlineDraft.date}
                endTime={format(addMinutes(inlineDraft.date, inlineDraft.durationMin || 30), 'HH:mm')}
                durationMin={inlineDraft.durationMin}
                onDurationChange={(min) => setInlineDraft((d) => (d ? { ...d, durationMin: min } : d))}
                onDateChange={(nextDate) => setInlineDraft((d) => (d ? { ...d, date: nextDate } : d))}
                onStartTimeChange={(h, m) => setInlineDraft((d) => (d ? { ...d, date: set(d.date, { hours: h, minutes: m, seconds: 0, milliseconds: 0 }) } : d))}
                color={inlineDraft.color}
                colorOptions={GOOGLE_CALENDAR_COLORS.map((color) => ({ id: color.id, hex: color.hex, label: color.id }))}
                onColorChange={(color) => setInlineDraft((d) => (d ? { ...d, color: color || undefined } : d))}
                calendar={inlineDraft.calendar}
                onCalendarChange={(c) => setInlineDraft((d) => (d ? { ...d, calendar: c } : d))}
                calendarOptions={calendars}
                doctor={inlineDraft.doctor}
                onDoctorChange={(doc) => setInlineDraft((d) => (d ? { ...d, doctor: doc } : d))}
                doctorOptions={doctors}
                patient={inlineDraft.patient}
                onPatientChange={(u) => setInlineDraft((d) => {
                    if (!d) return d;
                    // Patient's default doctor — only when the draft has no doctor yet
                    // (e.g. a doctor-column draft keeps the column's doctor).
                    const defaultDoctor = !d.doctor && u?.doctor_id
                        ? doctors.find((doc) => String(doc.id) === String(u.doctor_id)) ?? null
                        : null;
                    return { ...d, patient: u, ...(defaultDoctor ? { doctor: defaultDoctor } : {}) };
                })}
                services={inlineDraft.services}
                onServicesChange={(s) => setInlineDraft((d) => {
                    if (!d) return d;
                    return { ...d, services: s, durationMin: getDurationForServices(d, s) };
                })}
                notes={inlineDraft.notes}
                onNotesChange={(n) => setInlineDraft((d) => (d ? { ...d, notes: n } : d))}
                importedFromGoogle={inlineDraft.editing?.imported_from_google === true}
                summary={inlineDraft.summary}
                onSummaryChange={(v) => setInlineDraft((d) => (d ? { ...d, summary: v } : d))}
                walkIn={inlineDraft.isWalkIn === true}
                onWalkInChange={inlineDraft.rescheduling ? undefined : (v) => setInlineDraft((d) => (d ? { ...d, isWalkIn: v } : d))}
                overlapWarning={overlap}
                availabilityStatus={inlineAvailability}
                patientDebt={inlineDebt}
                cancelledCount={inlineCancelledCount}
                onViewStatement={inlineDraft.patient && canViewPatientStatement ? () => openAccountStatement(inlineDraft.patient!.id, inlineDraft.patient!.name) : undefined}
                isSaving={isSavingInline}
                onSave={saveInlineDraft.run}
                onCancel={requestInlineDraftClose}
                accentColor={accentColor}
                canCreatePatient={canCreateInlinePatient}
                canEditPatient={canEditInlinePatient}
                onRequestCreatePatient={(name) => setInlineCreatePatient({ open: true, initialName: name })}
                onEditPatient={inlineDraft.patient ? () => openPatientView({
                    userId: inlineDraft.patient!.id,
                    userName: inlineDraft.patient!.name,
                    userEmail: inlineDraft.patient!.email || undefined,
                    userPhone: inlineDraft.patient!.phone_number || undefined,
                    initialTab: 'info',
                    infoOnly: true,
                    showCancelAction: calendarMode === 'custom',
                }) : undefined}
                title={isRescheduling ? tReschedule('dialogTitle') : isEditing ? tInline('editTitle') : undefined}
                saveLabel={isRescheduling ? tReschedule('submit') : isEditing ? tInline('update') : undefined}
                // Día, hora y sede guardados de la cita (no lo que se está editando en la tarjeta).
                headerActions={inlineDraft.editing && !isRescheduling ? (
                    <CopyAppointmentSlotButton
                        appointment={inlineDraft.editing}
                        sedeName={sedeNameOf(inlineDraft.editing)}
                        locale={locale}
                        className="h-6 w-6 text-muted-foreground"
                        data-help-id="appointments.btn.copy-slot"
                    />
                ) : undefined}
            />
        );
    };

    // Esc follows the same guarded close path as Cancel and X. Radix layers get
    // first refusal so an open picker or nested dialog closes before the draft.
    React.useEffect(() => {
        if (!inlineDraft) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key !== 'Escape' || e.defaultPrevented || isSavingInline || isInlineDiscardConfirmOpen) return;
            const openLayer = document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [data-notifications-panel="open"]');
            if (openLayer) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            if (isInlineDraftDirty) {
                // Open after the Escape event finishes so the newly mounted
                // AlertDialog cannot consume the same key press and close itself.
                window.setTimeout(() => setIsInlineDiscardConfirmOpen(true), 0);
            } else {
                setInlineDraft(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [inlineDraft, isInlineDiscardConfirmOpen, isInlineDraftDirty, isSavingInline]);

    // Left-click on an empty slot → the centered inline draft in custom mode.
    // Outside custom mode, the saved inline preference still applies only to time grids.
    const handleSlotClick = React.useCallback((date: Date, context?: { groupBy: 'doctor' | 'calendar' | 'sede'; value: string }) => {
        // With the floating card the grid stays clickable: an empty slot moves the
        // open draft there instead of starting a new one.
        if (hasAnchoredInlineDraft) {
            if (!isSavingInline) moveInlineDraftTo(date, context);
            return;
        }
        const isTimeGrid = ['day', '2-day', '3-day', '4-day', '5-day', '6-day', 'week'].includes(currentView);
        if (isCustomMode || (calendarSettings?.inline_appointment_creation && isTimeGrid)) {
            // Fuera de la columna de un doctor: el único doctor activo, si hay uno solo.
            const draftDoctor = (context?.groupBy === 'doctor' ? (doctors.find((d) => String(d.id) === String(context.value)) ?? null) : null) ?? getSoleDoctor(doctors);
            const customCalendarId = isCustomMode ? (personalizedCalendarId ?? selectedCalendarIds[0] ?? null) : null;
            const draftCalendarId = context?.groupBy === 'calendar' ? context.value : customCalendarId;
            const draftCalendar = (draftCalendarId ? (calendars.find((c) => String(c.id) === String(draftCalendarId)) ?? null) : null) ?? findDoctorCalendar(draftDoctor, calendars);
            const draftContext = context ?? (draftCalendarId ? { groupBy: 'calendar' as const, value: String(draftCalendarId) } : undefined);
            setInlineDraft(createInlineDraftState({ date, context: draftContext, durationMin: newAppointmentMinutes, patient: null, services: [], doctor: draftDoctor, calendar: draftCalendar, notes: '', summary: '' }));
            return;
        }
        prepareSlot(date, context);
        setIsReschedulingMode(false);
        setCreateOpen(true);
    }, [prepareSlot, calendarSettings?.inline_appointment_creation, currentView, doctors, calendars, newAppointmentMinutes, isCustomMode, personalizedCalendarId, selectedCalendarIds, hasAnchoredInlineDraft, isSavingInline, moveInlineDraftTo]);

    // Opens the inline edit/reschedule card for an existing appointment. Custom
    // mode always uses this centered window, regardless of view or preference.
    // Returns true when it handled the request inline (so callers can fall back
    // to the modal form otherwise). Pass `rescheduling` to submit via the
    // reschedule endpoint (cancel old + create new) instead of an in-place update.
    const openInlineDraftForAppointment = React.useCallback((appointment: Appointment, rescheduling: boolean): boolean => {
        const isTimeGrid = ['day', '2-day', '3-day', '4-day', '5-day', '6-day', 'week'].includes(currentView);
        if (!isCustomMode && (!calendarSettings?.inline_appointment_creation || !isTimeGrid)) return false;
        const startStr = appointment.start?.dateTime;
        const start = startStr ? parseISO(startStr.replace(/Z$/, '')) : new Date();
        const endStr = appointment.end?.dateTime;
        const end = endStr ? parseISO(endStr.replace(/Z$/, '')) : addMinutes(start, 30);
        let durationMin = Math.round((end.getTime() - start.getTime()) / 60000);
        if (!Number.isFinite(durationMin) || durationMin <= 0) durationMin = 30;
        const doctor = doctors.find((d) => String(d.id) === String(appointment.doctorId)) ?? null;
        const calendar = calendars.find((c) => String(c.id) === String(appointment.calendar_source_id)) ?? null;
        // Las citas importadas de Google llegan sin paciente y el mapeo deja 'N/A':
        // sin id el selector tiene que verse vacío, no con ese texto.
        const patient = appointment.patientId
            ? ({
                id: appointment.patientId,
                name: appointment.patientName,
                email: appointment.patientEmail,
                phone_number: appointment.patientPhone,
            } as UserType)
            : null;
        // La duración de cada servicio se conserva: sin ella, agregar o quitar uno
        // recalcularía el total como si los que ya tenía la cita duraran 0.
        const draftServices: Service[] = Array.isArray(appointment.services)
            ? appointment.services.map((s: any) => ({ id: String(s.id), name: s.name, color: s.color, duration_minutes: Number(s.duration_minutes) || 0 } as Service))
            : [];
        // In custom mode the grid is a single calendar column, so the inline
        // draft must carry the calendar context to render in that column.
        const context = calendarMode === 'custom'
            ? { groupBy: 'calendar' as const, value: String(appointment.calendar_source_id) }
            : groupBy === 'doctor'
                ? { groupBy: 'doctor' as const, value: String(appointment.doctorId) }
                : groupBy === 'calendar'
                    ? { groupBy: 'calendar' as const, value: String(appointment.calendar_source_id) }
                    : undefined;
        setInlineDraft(createInlineDraftState({
            date: start,
            context,
            durationMin,
            patient,
            services: draftServices,
            doctor,
            calendar,
            notes: appointment.notes || '',
            // El mapper rellena el summary con el placeholder "Ninguno" cuando la cita
            // no trae uno; en el campo eso tiene que verse vacío.
            summary: appointment.summary && appointment.summary !== t('createDialog.none') ? appointment.summary : '',
            // Solo el color propio: el resuelto (heredado) convertiría la herencia en etiqueta al guardar.
            color: getOwnAppointmentColor(appointment),
            isWalkIn: appointment.is_walk_in,
            editing: appointment,
            rescheduling,
        }));
        // El listado de citas no siempre trae la duración de los servicios: se
        // completa del catálogo (o del backend) sin tocar la duración guardada.
        if (draftServices.some((s) => !s.duration_minutes)) {
            withServiceDurations(draftServices, services).then((enriched) => {
                const durations = new Map(enriched.map((s) => [String(s.id), s.duration_minutes]));
                setInlineDraft((d) => (d && d.editing?.id === appointment.id
                    ? {
                        ...d,
                        services: d.services.map((s) => {
                            const duration = durations.get(String(s.id));
                            return !s.duration_minutes && duration ? { ...s, duration_minutes: duration } : s;
                        }),
                    }
                    : d));
            });
        }
        return true;
    }, [calendarSettings?.inline_appointment_creation, currentView, doctors, calendars, services, groupBy, calendarMode, isCustomMode, t]);

    // Edit an existing appointment: inline edit card when the inline-creation
    // preference is on (and on a time-grid view), otherwise the modal form.
    const handleEditAppointment = React.useCallback((appointment: Appointment) => {
        if (openInlineDraftForAppointment(appointment, false)) {
            return;
        }
        // Deferred: often called from a ContextMenuItem's onSelect. Radix's menu and
        // this dialog both lock document.body's pointer-events while open/closing;
        // opening the dialog in the same tick the menu starts its (animated) unmount
        // races that lock and can leave the dialog unclosable. Letting the menu
        // finish unwinding first (next tick) avoids the overlap.
        setTimeout(() => {
            setEditingAppointment(appointment);
            setIsReschedulingMode(false);
            setCreateOpen(true);
        }, 0);
    }, [openInlineDraftForAppointment]);

    const handleCreateAppointmentFromSlot = React.useCallback((slot: CalendarSlotContextMenuContext) => {
        handleSlotClick(slot.date, slot.context);
    }, [handleSlotClick]);

    const handleCreateReminderFromSlot = React.useCallback((slot: CalendarSlotContextMenuContext) => {
        setEditingReminder(null);
        setReminderInitialDate(slot.date);
        setReminderInitialType('reminder');
        setReminderInitialCalendarId(
            slot.context?.groupBy === 'calendar' && slot.context.value !== UNASSIGNED_CALENDAR_GROUP_ID
                ? slot.context.value
                : null,
        );
        setIsReminderFormOpen(true);
    }, []);

    const handleCreateNoteFromSlot = React.useCallback((slot: CalendarSlotContextMenuContext) => {
        setEditingReminder(null);
        setReminderInitialDate(slot.date);
        setReminderInitialType('note');
        setReminderInitialCalendarId(
            slot.context?.groupBy === 'calendar' && slot.context.value !== UNASSIGNED_CALENDAR_GROUP_ID
                ? slot.context.value
                : null,
        );
        setIsReminderFormOpen(true);
    }, []);


    // Keep grouping in sync with the saved calendar settings whenever the
    // Show/Hide calendar or doctor selection changes. Previously, hiding all
    // calendars/doctors forced groupBy='none' and the grouping was lost when they
    // were shown again; now we re-apply the configured grouping so it persists.
    React.useEffect(() => {
        if (!calendarSettings) return;
        const desired = calendarSettings.grouped_by as CalendarGroupBy;
        setGroupBy((prev) => (prev === desired ? prev : desired));
    }, [selectedDoctorIds, selectedCalendarIds, calendarSettings]);

    const loadLinkedSession = React.useCallback(async (appointment: Appointment, signal?: AbortSignal) => {
        const patientId = appointment.patientId;
        if (!patientId) { setLinkedSession(null); return; }
        setIsLoadingLinkedSession(true);
        try {
            const data = await api.get(API_ROUTES.CLINIC_HISTORY.PATIENT_SESSIONS, { user_id: patientId });
            if (signal?.aborted) return;
            const sessions: any[] = Array.isArray(data) ? data : (data.patient_sessions || data.data || []);
            const match = sessions.find((s: any) => s?.appointment_id?.toString() === appointment.id);
            // Keep the context-menu session label ("Register" vs "Edit") in sync.
            setSessionExistsMap((prev) => ({ ...prev, [appointment.id]: !!match }));
            if (match) {
                const s = match;
                setLinkedSession({
                    sesion_id: Number(s.sesion_id),
                    tipo_sesion: s.tipo_sesion,
                    fecha_sesion: s.fecha_sesion || '',
                    diagnostico: s.diagnostico || null,
                    procedimiento_realizado: s.procedimiento_realizado || '',
                    notas_clinicas: s.notas_clinicas || '',
                    plan_proxima_cita: s.plan_proxima_cita,
                    fecha_proxima_cita: s.fecha_proxima_cita,
                    doctor_id: s.doctor_id || null,
                    doctor_name: s.doctor_name || s.nombre_doctor,
                    nombre_doctor: s.nombre_doctor || s.doctor_name,
                    estado_odontograma: s.estado_odontograma,
                    tratamientos: s.tratamientos || [],
                    archivos_adjuntos: s.archivos_adjuntos || [],
                    quote_id: s.quote_id?.toString(),
                    quote_doc_no: s.quote_doc_no,
                    appointment_id: s.appointment_id?.toString(),
                });
            } else {
                setLinkedSession(null);
            }
        } catch {
            if (signal?.aborted) return;
            setLinkedSession(null);
        } finally {
            if (!signal?.aborted) setIsLoadingLinkedSession(false);
        }
    }, []);

    const loadQuoteInfo = React.useCallback(async (quoteId: string, signal?: AbortSignal) => {
        setIsLoadingQuoteInfo(true);
        try {
            const [ordersData, invoicesData] = await Promise.all([
                api.get(API_ROUTES.SALES.QUOTES_ORDERS, { quote_id: quoteId }).catch(() => []),
                api.get(API_ROUTES.SALES.QUOTES_INVOICES, { quote_id: quoteId }).catch(() => []),
            ]);
            if (signal?.aborted) return;
            const orders: any[] = Array.isArray(ordersData) ? ordersData : (ordersData.orders || ordersData.data || []);
            const invoices: any[] = Array.isArray(invoicesData) ? invoicesData : (invoicesData.invoices || invoicesData.data || []);
            const firstOrder = orders.length > 0 ? orders[0] : null;
            setQuoteOrder(firstOrder ? {
                id: String(firstOrder.id || ''),
                doc_no: firstOrder.doc_no,
                user_id: firstOrder.user_id,
                quote_id: firstOrder.quote_id,
                quote_doc_no: firstOrder.quote_doc_no,
                status: firstOrder.status || 'pending',
                is_invoiced: firstOrder.is_invoiced ?? false,
                currency: firstOrder.currency,
                createdAt: firstOrder.created_at || firstOrder.createdAt || '',
                updatedAt: firstOrder.updated_at || firstOrder.updatedAt || '',
            } : null);
            setQuoteInvoices(invoices.map((inv: any) => ({
                id: String(inv.id || ''),
                invoice_ref: inv.invoice_ref || '',
                doc_no: inv.doc_no || inv.invoice_doc_no,
                order_id: inv.order_id || '',
                order_doc_no: inv.order_doc_no,
                invoice_doc_no: inv.invoice_doc_no || inv.doc_no,
                quote_id: inv.quote_id || quoteId,
                quote_doc_no: inv.quote_doc_no,
                user_name: inv.user_name || '',
                user_id: inv.user_id || '',
                total: parseFloat(inv.total) || 0,
                paid_amount: parseFloat(inv.paid_amount) || 0,
                status: inv.status || 'draft',
                payment_status: inv.payment_state || inv.payment_status || 'unpaid',
                type: inv.type || 'invoice',
                currency: inv.currency,
                is_historical: inv.is_historical || false,
                createdAt: inv.created_at || inv.createdAt || '',
                updatedAt: inv.updated_at || inv.updatedAt || '',
            })));
        } catch {
            if (signal?.aborted) return;
            setQuoteOrder(null);
            setQuoteInvoices([]);
        } finally {
            if (!signal?.aborted) setIsLoadingQuoteInfo(false);
        }
    }, []);

    // Estable a propósito: es prop de cada card de la rejilla, que está memoizada.
    // `loadLinkedSession` y `loadQuoteInfo` son useCallback sin dependencias.
    const handleEventClick = React.useCallback((
        eventData: (Appointment & { kind?: 'appointment' }) | (CalendarReminder & { kind?: 'reminder' }),
        anchorRect?: DOMRect,
        opts?: { forceSidePanel?: boolean },
    ) => {
        if (eventData.kind === 'reminder') {
            // En modo custom, igual que las citas: ventana flotante anclada a la card en
            // vez del panel lateral. Sin rect (vistas que no posicionan cards) se cae al
            // panel, que siempre funciona.
            // En móvil se abre igual, como sheet inferior (no necesita rect).
            if (calendarMode === 'custom' && (anchorRect || isMobile)) {
                setQuickView(null);
                setReminderQuickView({ reminder: eventData, anchorRect });
                return;
            }
            setSelectedReminder(eventData);
            setIsReminderPanelOpen(true);
            return;
        }

        const appointment = eventData as Appointment;
        if (calendarMode === 'custom' && !opts?.forceSidePanel) {
            // En este modo el panel lateral no se usa: el clic simple abre la ventana
            // flotante de detalle, anclada a la card. Sin rect (vistas que no
            // posicionan cards) se mantiene el comportamiento anterior de no abrir nada.
            setSelectedAppointment(null);
            setIsDetailViewOpen(false);
            eventClickAbortRef.current?.abort();
            setReminderQuickView(null);
            setQuickView(anchorRect || isMobile ? { appointment, anchorRect } : null);
            return;
        }
        eventClickAbortRef.current?.abort();
        const controller = new AbortController();
        eventClickAbortRef.current = controller;

        setSelectedAppointment(appointment);
        setLinkedSession(null);
        setQuoteOrder(null);
        setQuoteInvoices([]);
        setIsLoadingQuoteInfo(false);
        setIsDetailViewOpen(true);

        const tasks: Promise<void>[] = [loadLinkedSession(appointment, controller.signal)];
        if (appointment.quote_id) tasks.push(loadQuoteInfo(appointment.quote_id, controller.signal));
        Promise.all(tasks);
    }, [calendarMode, isMobile, loadLinkedSession, loadQuoteInfo]);

    // ── Buscar cita — efecto de búsqueda con debounce ────────────────────────
    // Se dispara solo con el panel abierto y >= SEARCH_MIN_CHARS. El pedido (y el
    // spinner) esperan SEARCH_DEBOUNCE_MS de inactividad: mientras se tipea, el
    // cleanup cancela el timeout y `isSearching` nunca se prende, así el ícono de
    // carga no parpadea tecla a tecla. `searchReqIdRef` descarta respuestas fuera
    // de orden (el cliente HTTP no soporta abortar).
    React.useEffect(() => {
        if (!searchActive) return;
        const term = searchQuery.trim();
        if (term.length < SEARCH_MIN_CHARS) {
            searchReqIdRef.current++; // invalida cualquier respuesta en vuelo
            setSearchResults([]);
            setIsSearching(false);
            setSearchHasSearched(false);
            setSearchError(false);
            return;
        }
        const handle = setTimeout(async () => {
            const reqId = ++searchReqIdRef.current;
            setIsSearching(true);
            try {
                const rows = await searchAppointments({
                    q: term,
                    calendarSourceIds: searchCalendarIds.length > 0 ? searchCalendarIds : undefined,
                    limit: 50,
                });
                if (reqId !== searchReqIdRef.current) return;
                const mapped = rows
                    .map((row) => mapApiAppointmentRow(row, calendars, services, doctors, t, colorSourcesFor))
                    .filter((a): a is Appointment => a !== null);
                setSearchResults(mapped);
                setSearchError(false);
            } catch (err) {
                if (reqId !== searchReqIdRef.current) return;
                console.error('Appointment search failed:', err);
                setSearchResults([]);
                // El panel distingue error de "sin resultados" y ofrece reintentar.
                setSearchError(true);
            } finally {
                if (reqId === searchReqIdRef.current) {
                    setIsSearching(false);
                    setSearchHasSearched(true);
                }
            }
        }, SEARCH_DEBOUNCE_MS);
        return () => clearTimeout(handle);
    }, [searchActive, searchQuery, searchCalendarIds, calendars, services, doctors, t, colorSourcesFor, searchRetryNonce]);

    // El chip colapsado es solo para mobile: en desktop el panel siempre se muestra.
    React.useEffect(() => {
        if (!isMobile && searchCollapsed) setSearchCollapsed(false);
    }, [isMobile, searchCollapsed]);

    const searchResultItems = React.useMemo<CalendarSearchResult[]>(() => {
        const noneLabel = t('createDialog.none');
        return searchResults
            .map((a): CalendarSearchResult | null => {
                const startStr = a.start?.dateTime;
                const start = startStr ? parseISO(startStr.replace(/Z$/, '')) : null;
                if (!start || !isValid(start)) return null;
                const patient = a.patientName && a.patientName !== 'N/A' ? a.patientName : undefined;
                const summary = a.summary && a.summary !== noneLabel ? a.summary : undefined;
                const title = summary || a.services?.[0]?.name || patient || tSearch('untitled');
                return {
                    id: a.id,
                    title,
                    subtitle: patient,
                    meta: a.doctorName && a.doctorName !== 'Doctor' ? a.doctorName : undefined,
                    start,
                    status: a.status,
                };
            })
            .filter((r): r is CalendarSearchResult => r !== null);
    }, [searchResults, t, tSearch]);

    const handleToggleSearch = React.useCallback(() => {
        if (!searchActive) {
            // Buscar, huecos y lotes son mutuamente excluyentes.
            setIsBulkMode(false);
            setGapsActive(false);
            setSelectedGap(null);
            setSearchCollapsed(false);
            setSearchActive(true);
            return;
        }
        // Activo + colapsado (mobile, tras elegir un resultado): reabrir el panel.
        if (searchCollapsed) {
            setSearchCollapsed(false);
            return;
        }
        // Activo + visible: cerrar del todo.
        setSearchActive(false);
        resetSearchState();
    }, [searchActive, searchCollapsed, resetSearchState]);

    /** Vuelve a mostrar el panel desde el chip flotante (mobile). */
    const handleExpandSearch = React.useCallback(() => setSearchCollapsed(false), []);

    const handleCloseSearch = React.useCallback(() => {
        setSearchActive(false);
        resetSearchState();
    }, [resetSearchState]);

    React.useEffect(() => () => pendingQuickViewCancelRef.current?.(), []);

    /** En modo personalizado el detalle de una cita es la ventana flotante anclada a
     *  la card (`AppointmentQuickView`, ver `handleEventClick`), no el panel lateral.
     *  Al elegir un resultado del buscador la card todavía no existe en el DOM (recién
     *  se están cambiando filtros/fecha arriba); hay que esperar a que aparezca y a que
     *  termine el scroll de centrado de `Calendar.tsx` — abrir el popover mientras ese
     *  scroll sigue en curso hace que su propio listener de scroll lo cierre al instante
     *  (ver appointment-quick-view.tsx). */
    const openCustomQuickViewForResult = React.useCallback((appt: Appointment) => {
        pendingQuickViewCancelRef.current?.();
        let cancelled = false;
        let raf = 0;
        const startedAt = Date.now();
        const selector = `[data-event-id="${(typeof CSS !== 'undefined' && CSS.escape) ? CSS.escape(appt.id) : appt.id}"]`;

        const waitForScrollSettle = (el: HTMLElement) => {
            const scroller = el.closest('.day-view-container, .overflow-y-auto') as HTMLElement | null;
            let lastTop = -1;
            let lastLeft = -1;
            let stableFrames = 0;
            const tick = () => {
                if (cancelled) return;
                const top = scroller?.scrollTop ?? 0;
                const left = scroller?.scrollLeft ?? 0;
                const stable = top === lastTop && left === lastLeft;
                lastTop = top;
                lastLeft = left;
                stableFrames = stable ? stableFrames + 1 : 0;
                if (stableFrames > 6 || Date.now() - startedAt > 2000) {
                    handleEventClick({ ...appt, kind: 'appointment' }, el.getBoundingClientRect());
                    return;
                }
                raf = requestAnimationFrame(tick);
            };
            raf = requestAnimationFrame(tick);
        };

        const waitForCard = () => {
            if (cancelled) return;
            const el = document.querySelector<HTMLElement>(selector);
            if (el) { waitForScrollSettle(el); return; }
            if (Date.now() - startedAt > 4000) return; // agenda oculta o fuera del rango cargado
            raf = requestAnimationFrame(waitForCard);
        };
        raf = requestAnimationFrame(waitForCard);

        pendingQuickViewCancelRef.current = () => { cancelled = true; cancelAnimationFrame(raf); };
    }, [handleEventClick]);

    /** Salta a una cita, la resalta y abre su detalle (buscador y comandos de voz). */
    const focusAppointment = React.useCallback((appt: Appointment) => {

        // La búsqueda es global, pero la grilla solo dibuja las citas de las agendas
        // y los doctores visibles. Si la cita elegida cae fuera de ese filtro, se
        // suman su agenda y su doctor a lo visible (sin quitar nada) para que
        // aparezca en la grilla y se pueda resaltar. Cambiar `selectedCalendarIds`
        // además re-dispara el fetch, que está acotado a esas agendas.
        const calId = String(appt.calendar_source_id || appt.calendar_id || '');
        if (calId) {
            setSelectedCalendarIds((prev) => (prev.includes(calId) ? prev : [...prev, calId]));
            // En modo personalizado la grilla muestra una sola agenda: hay que
            // apuntarla a la de esta cita.
            if (isCustomMode) setPersonalizedCalendarId(calId);
        }
        const docId = String(appt.doctorId || '');
        if (docId) {
            setSelectedDoctorIds((prev) => (prev.includes(docId) ? prev : [...prev, docId]));
        }

        const startStr = appt.start?.dateTime;
        const start = startStr ? parseISO(startStr.replace(/Z$/, '')) : null;
        const focusDate = start && isValid(start) ? new Date(start.getTime()) : null;

        // En mobile, si la vista es multi-día o mes, la cita quedaría en otra
        // columna (sin scroll horizontal a mano) o como un punto sin card. Se
        // cambia a vista "día" para caer exactamente en su día; `Calendar`
        // re-aplica el `focusDate` al adoptar la vista nueva. La agenda ya lista
        // todos los días, así que se deja.
        if (isMobile) {
            setCurrentView((cur) => (cur !== 'day' && cur !== 'schedule' ? 'day' : cur));
            setInlineDraft(null);
        }

        // Salta el calendario a la fecha de la cita — Date nuevo en cada elección
        // para que el efecto de `focusDate` corra aunque el día no cambie.
        if (focusDate) setSearchFocusDate(focusDate);

        // Resalta su card en la grilla (scroll + halo). El nonce fuerza el re-halo.
        setFocusedEvent((prev) => ({ id: appt.id, nonce: (prev?.nonce ?? 0) + 1 }));
        // En mobile el panel tapa casi toda la pantalla: se colapsa a un chip
        // flotante para poder ver la cita marcada. En desktop se deja abierto.
        if (isMobile) setSearchCollapsed(true);
        if (isCustomMode) {
            // Modo personalizado: detalle inline (ventana flotante anclada a la card),
            // no el panel lateral — igual que un clic directo sobre la card.
            openCustomQuickViewForResult(appt);
        } else {
            // Resto de vistas: el detalle siempre vive en el panel lateral.
            handleEventClick({ ...appt, kind: 'appointment' }, undefined, { forceSidePanel: true });
        }
    }, [handleEventClick, isCustomMode, isMobile, setCurrentView, setInlineDraft, setPersonalizedCalendarId, openCustomQuickViewForResult]);

    const handleSelectSearchResult = React.useCallback((result: CalendarSearchResult) => {
        const appt = searchResults.find((a) => a.id === result.id);
        if (!appt) return;
        setSelectedSearchId(result.id);
        focusAppointment(appt);
    }, [searchResults, focusAppointment]);

    // Keep the panel's quote/invoice section in sync when the selected appointment's
    // quote changes (inline change/associate/create a quote, or quick bill).
    const selectedQuoteId = selectedAppointment?.quote_id;
    React.useEffect(() => {
        if (!isDetailViewOpen) return;
        if (selectedQuoteId) {
            loadQuoteInfo(selectedQuoteId);
        } else {
            setQuoteOrder(null);
            setQuoteInvoices([]);
        }
    }, [selectedQuoteId, isDetailViewOpen, loadQuoteInfo]);

    const handleSaveReminder = React.useCallback(async (values: ReminderFormValues) => {
        const now = toLocalISOString(new Date());
        const reminderId = editingReminder?.id ?? (
            typeof crypto !== 'undefined' && 'randomUUID' in crypto
                ? crypto.randomUUID()
                : `local-${Date.now()}`
        );
        const optimisticReminder: CalendarReminder = {
            id: reminderId,
            type: values.type,
            calendar_id: values.calendar_id,
            title: values.title,
            description: values.description,
            start_datetime: values.start_datetime,
            end_datetime: values.end_datetime,
            color: values.color,
            priority: values.priority,
            status: editingReminder?.status ?? 'pending',
            visibility: values.visibility,
            is_all_day: values.is_all_day,
            series_id: editingReminder?.series_id ?? null,
            created_by: editingReminder?.created_by ?? user?.id ?? null,
            created_at: editingReminder?.created_at ?? now,
            updated_at: editingReminder ? now : null,
        };

        setReminders((prev) => {
            if (editingReminder) {
                return prev.map((item) => (item.id === editingReminder.id ? optimisticReminder : item));
            }
            return [...prev, optimisticReminder];
        });
        setSelectedReminder((prev) => (prev && prev.id === optimisticReminder.id ? optimisticReminder : prev));
        // `editingReminder` NO se limpia acá: si el guardado falla, el diálogo
        // sigue abierto y el reintento debe seguir siendo una edición (con id),
        // no un alta nueva. Lo limpia el `onOpenChange` cuando el diálogo se cierra.

        try {
            const response = await api.post(API_ROUTES.REMINDERS_UPSERT, {
                id: editingReminder?.id || undefined,
                type: values.type,
                calendar_id: values.calendar_id,
                title: values.title,
                description: values.description,
                start_datetime: values.start_datetime,
                end_datetime: values.end_datetime,
                color: values.color,
                priority: values.priority,
                status: editingReminder?.status ?? 'pending',
                visibility: values.visibility,
                is_all_day: values.is_all_day,
                recurrence: values.recurrence,
                scope: editingReminder ? pendingScope : 'occurrence',
                raise_alert: editingReminder?.raise_alert ?? true,
                created_by: editingReminder?.created_by ?? user?.id ?? undefined,
            }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
            const result = Array.isArray(response) ? response[0] : response;
            if (result?.error || (result?.code && result.code >= 400)) {
                throw new Error(result?.message || tReminders('errorDesc'));
            }

            const savedReminder = normalizeReminder(result?.reminder || result);
            if (savedReminder) {
                setReminders((prev) => {
                    const filtered = prev.filter((item) => item.id !== reminderId && item.id !== savedReminder.id);
                    return [...filtered, savedReminder];
                });
                setSelectedReminder((prev) => (prev && (prev.id === reminderId || prev.id === savedReminder.id) ? savedReminder : prev));
            }
            toast({ title: tReminders('saved') });
            // Una serie reescribe varias filas de golpe; el parche optimista de una sola
            // no alcanza para reflejarlo.
            if (values.recurrence || editingReminder?.series_id) refreshCalendarDataRef.current();
            refreshReminders();
        } catch (error) {
            // Rollback: el ítem optimista se descarta recargando del backend. El
            // diálogo muestra el error inline y conserva lo que el usuario escribió.
            refreshCalendarDataRef.current();
            throw error;
        }
    }, [editingReminder, pendingScope, tReminders, toast, refreshReminders, user]);

    const openReminderForm = React.useCallback((reminder: CalendarReminder, scope: CalendarItemScope) => {
        setPendingScope(scope);
        setEditingReminder(reminder);
        setReminderInitialDate(null);
        setReminderInitialType(reminder.type);
        setReminderInitialCalendarId(reminder.calendar_id);
        setIsReminderFormOpen(true);
    }, []);

    const handleEditReminder = React.useCallback((reminder: CalendarReminder) => {
        if (isRecurringReminder(reminder)) {
            setScopePrompt({ action: 'edit', reminder });
            return;
        }
        openReminderForm(reminder, 'occurrence');
    }, [openReminderForm]);

    const runMarkReminderDone = React.useCallback(async (reminder: CalendarReminder) => {
        const now = toLocalISOString(new Date());
        const updated: CalendarReminder = { ...reminder, status: 'done', updated_at: now, completed_at: now };
        setReminders((prev) => prev.map((item) => (item.id === reminder.id ? updated : item)));
        setSelectedReminder(updated);
        try {
            const response = await api.post(API_ROUTES.REMINDERS_UPSERT, {
                ...reminder,
                status: 'done',
                raise_alert: reminder.raise_alert ?? true,
            }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
            const result = Array.isArray(response) ? response[0] : response;
            if (result?.error || (result?.code && result.code >= 400)) {
                throw new Error(result?.message || tReminders('errorDesc'));
            }
            const savedReminder = normalizeReminder(result?.reminder || result);
            if (savedReminder) {
                setReminders((prev) => prev.map((item) => (item.id === reminder.id ? savedReminder : item)));
                setSelectedReminder(savedReminder);
            }
            toast({ title: tReminders('done') });
            return true;
        } catch (error) {
            toast({
                variant: 'destructive',
                title: tReminders('error'),
                description: describeError(error, tReminders('errorDesc')),
            });
            refreshCalendarDataRef.current();
            return false;
        }
    }, [tReminders, toast, describeError]);

    const runDeleteReminderWithScope = React.useCallback(async (reminder: CalendarReminder, scope: CalendarItemScope) => {
        // Con alcance de serie desaparece más de una fila, así que la baja optimista
        // saca todas las de la serie en vez de solo la clickeada.
        setReminders((prev) => prev.filter((item) => (
            scope === 'series' && reminder.series_id
                ? item.series_id !== reminder.series_id
                : item.id !== reminder.id
        )));
        setSelectedReminder(null);
        setIsReminderPanelOpen(false);
        try {
            const response = await api.post(API_ROUTES.REMINDERS_DELETE, { id: reminder.id, scope }, undefined, undefined, {
                timeoutMs: REQUEST_TIMEOUT_MS.mutation,
            });
            const result = Array.isArray(response) ? response[0] : response;
            if (result?.error || (result?.code && result.code >= 400)) {
                throw new Error(result?.message || tReminders('errorDesc'));
            }
            toast({ title: tReminders('deleted') });
            return true;
        } catch (error) {
            toast({
                variant: 'destructive',
                title: tReminders('error'),
                description: describeError(error, tReminders('errorDesc')),
            });
            refreshCalendarDataRef.current();
            return false;
        }
    }, [tReminders, toast, describeError]);

    // Bloqueo por recordatorio: marcar hecho o borrar dos veces seguidas ya no
    // dispara dos POST (el segundo se ignora mientras el primero está en vuelo).
    const markReminderDoneAction = useKeyedAsyncAction(
        async (reminder: CalendarReminder) => runMarkReminderDone(reminder),
        { showErrorToast: false },
    );
    const reminderDeleteAction = useKeyedAsyncAction(
        async (reminder: CalendarReminder, scope: CalendarItemScope) => runDeleteReminderWithScope(reminder, scope),
        { showErrorToast: false },
    );

    const handleMarkReminderDone = (reminder: CalendarReminder) => {
        void markReminderDoneAction.run(reminder.id, reminder);
    };

    const deleteReminderWithScope = (reminder: CalendarReminder, scope: CalendarItemScope) => {
        void reminderDeleteAction.run(reminder.id, reminder, scope);
    };

    const isReminderActionPending = (reminder: CalendarReminder) =>
        markReminderDoneAction.isPending(reminder.id) || reminderDeleteAction.isPending(reminder.id);

    const handleDeleteReminder = React.useCallback((reminder: CalendarReminder) => {
        if (isRecurringReminder(reminder)) {
            setScopePrompt({ action: 'delete', reminder });
            return;
        }
        void reminderDeleteAction.run(reminder.id, reminder, 'occurrence');
    }, [reminderDeleteAction]);

    const handleEdit = (appointment: Appointment) => {
        if (calendarMode === 'custom' && openInlineDraftForAppointment(appointment, false)) {
            return;
        }
        setEditingAppointment(appointment);
        setIsReschedulingMode(false);
        setCreateOpen(true);
    };

    const handleReschedule = (appointment: Appointment) => {
        // In custom mode, reschedule reuses the same inline card that create/edit
        // use, submitting via the reschedule endpoint on save.
        if (calendarMode === 'custom' && openInlineDraftForAppointment(appointment, true)) {
            return;
        }
        setEditingAppointment(appointment);
        setIsReschedulingMode(true);
        setVoiceRescheduleTo(null);
        setCreateOpen(true);
    };

    // Quick doctor/room reassignment (upsert) from the calendar context menu or
    // Quick doctor/room reassignment (upsert) from the calendar context menu or
    // the detail panel — no confirmation step, optimistic UI, then a silent refresh.
    //
    // Bloqueo POR CITA (`useKeyedAsyncAction`): solo esa fila queda pendiente y sus
    // ítems de menú deshabilitados, así dos selecciones rápidas no compiten por el
    // mismo upsert (ganaba la respuesta más vieja).
    const reassignAction = useKeyedAsyncAction(
        async (appointment: Appointment, change: AppointmentReassignChange) => {
            const updated = await reassignAppointmentField(appointment, change);
            setAppointments((prev) => prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)));
            setSelectedAppointment((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
            refreshCalendarDataRef.current();
            return change;
        },
        {
            onSuccess: (change) => {
                toast({ title: change.doctor ? tToasts('doctorReassigned') : tToasts('calendarReassigned') });
            },
            onError: (error) => {
                toast({
                    variant: 'destructive',
                    title: tToasts('error'),
                    description: describeError(error, tToasts('unexpectedError')),
                });
            },
            showErrorToast: false,
        },
    );

    const handleReassign = (appointment: Appointment, change: AppointmentReassignChange) => {
        void reassignAction.run(appointment.id, appointment, change);
    };

    const isReassignPending = (appointment: Appointment) => reassignAction.isPending(appointment.id);

    // ── Mover / redimensionar por arrastre ───────────────────────────────────

    /** Veto por evento y modo, evaluado en el pointerdown de la card. */
    const canDragCalendarEvent = React.useCallback((event: CalendarEvent, mode: CalendarDragMode): boolean => {
        const data = event.data as (Appointment & { kind?: 'appointment' }) | (CalendarReminder & { kind?: 'reminder' }) | undefined;
        if (!data) return false;
        if (data.kind === 'reminder') {
            // `canManageReminder` ya se aplicó al construir los eventos: si un ítem se
            // dibuja, el usuario puede gestionarlo. Lo único que falta es que un
            // recordatorio puntual (sin fin) no tiene borde inferior que arrastrar.
            return mode === 'move' || !!(data as CalendarReminder).end_datetime;
        }
        return !event.locked;
    }, []);

    /**
     * Único camino de guardado para el drop y para el resize.
     *
     * Va por `reassignAppointmentField` (upsert en sitio) y no por el hook de
     * reprogramación: `/appointments/reschedule` cancela la cita original y crea otra
     * con id nuevo, lo que rompe el pintado optimista y deja rastro de cancelación.
     * Arrastrar es corregir la hora, no reprogramar con el paciente; el menú
     * contextual "Reprogramar" sigue haciendo lo otro.
     */
    const runApplyEventTimeChange = React.useCallback(async (result: CalendarDragResult): Promise<boolean> => {
        const { data, start, end, originalStart, originalEnd, mode } = result;
        if (start.getTime() === originalStart.getTime() && end.getTime() === originalEnd.getTime()) return true;

        const targetCalendarId = result.context?.groupBy === 'calendar'
            ? String(result.context.value)
            : (personalizedCalendarId ?? undefined);

        const isReminder = (data as { kind?: string }).kind === 'reminder';

        // La vista ya lo marcó en rojo mientras se arrastraba; acá se vuelve a
        // preguntar contra los horarios directamente, que es la fuente autoritativa
        // y cubre días fuera de la ventana renderizada.
        //
        // Solo para las citas: "no disponible" acota cuándo se puede atender a un
        // paciente, no cuándo el equipo puede anotarse una nota o un recordatorio.
        // Uno puesto justo en el hueco de cierre es un caso legítimo, y de hecho se
        // puede crear ahí — cortarlo acá solo impedía moverlo después.
        if (!isReminder && (result.blocked || isDateTimeBlocked(start, targetCalendarId, end))) {
            toast({ variant: 'destructive', title: tToasts('slotBlockedTitle'), description: tToasts('slotBlockedDescription') });
            return false;
        }

        // Siempre toLocalISOString: toISOString() corre la cita 3 h en GMT-3.
        const nextStart = toLocalISOString(start);
        const nextEnd = toLocalISOString(end);

        if (isReminder) {
            const reminder = data as CalendarReminder;
            // Un recordatorio puntual que solo se mueve sigue siendo puntual.
            const nextEndValue = (!reminder.end_datetime && mode === 'move') ? null : nextEnd;
            const optimistic: CalendarReminder = { ...reminder, start_datetime: nextStart, end_datetime: nextEndValue };
            setReminders((prev) => prev.map((item) => (item.id === reminder.id ? optimistic : item)));
            try {
                const response = await api.post(API_ROUTES.REMINDERS_UPSERT, {
                    ...reminder,
                    start_datetime: nextStart,
                    end_datetime: nextEndValue,
                    raise_alert: reminder.raise_alert ?? true,
                }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
                const res = Array.isArray(response) ? response[0] : response;
                if (res?.error || (res?.code && res.code >= 400)) throw new Error(res?.message || tReminders('errorDesc'));
                const saved = normalizeReminder(res?.reminder || res);
                if (saved) setReminders((prev) => prev.map((item) => (item.id === reminder.id ? saved : item)));
                toast({ title: mode === 'move' ? tToasts('appointmentMoved') : tToasts('appointmentResized') });
                return true;
            } catch (error) {
                // Rollback local en vez de refetch: una card que se queda mal puesta
                // hasta que vuelve la red se lee como un bug.
                setReminders((prev) => prev.map((item) => (item.id === reminder.id ? reminder : item)));
                toast({
                    variant: 'destructive',
                    title: tReminders('error'),
                    description: describeError(error, tReminders('errorDesc')),
                });
                return false;
            }
        }

        const appointment = data as Appointment;
        setAppointments((prev) => prev.map((a) => (a.id === appointment.id
            ? { ...a, start: { ...a.start, dateTime: nextStart }, end: { ...a.end, dateTime: nextEnd }, date: nextStart.slice(0, 10), time: nextStart.slice(11, 16) }
            : a)));
        try {
            // Se le pasa la cita PRE-mutación: de ahí sale el payload del upsert.
            const updated = await reassignAppointmentField(appointment, { start: nextStart, end: nextEnd });
            setAppointments((prev) => prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)));
            setSelectedAppointment((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
            toast({
                title: mode === 'move' ? tToasts('appointmentMoved') : tToasts('appointmentResized'),
                description: mode === 'move'
                    ? tToasts('appointmentMovedDesc', { date: format(start, 'dd/MM/yyyy'), time: format(start, 'HH:mm') })
                    : tToasts('appointmentResizedDesc', {
                        start: format(start, 'HH:mm'),
                        end: format(end, 'HH:mm'),
                        minutes: Math.round((end.getTime() - start.getTime()) / 60000),
                    }),
            });
            return true;
        } catch (error) {
            setAppointments((prev) => prev.map((a) => (a.id === appointment.id ? appointment : a)));
            toast({
                variant: 'destructive',
                title: tToasts('error'),
                description: describeError(error, tToasts('unexpectedError')),
            });
            return false;
        }
    }, [personalizedCalendarId, isDateTimeBlocked, toast, tToasts, tReminders, describeError]);

    // Bloqueo por evento para mover/redimensionar (drag, resize y los submenús
    // "Mover a…"/"Duración"): dos gestos seguidos no compiten por el mismo upsert.
    const eventTimeAction = useKeyedAsyncAction(
        async (result: CalendarDragResult) => runApplyEventTimeChange(result),
        { showErrorToast: false },
    );
    const applyEventTimeChange = (result: CalendarDragResult) => {
        void eventTimeAction.run(String(result.eventId), result);
    };

    /** Cambio de horario elegido desde un menú ("Mover a…" / "Duración"), no por arrastre. */
    const retimeAppointment = (appointment: Appointment, nextStart: Date, nextEnd: Date) => {
        const originalStart = appointment.start?.dateTime ? parseISO(appointment.start.dateTime.replace(/Z$/, '')) : null;
        const originalEnd = appointment.end?.dateTime ? parseISO(appointment.end.dateTime.replace(/Z$/, '')) : null;
        if (!originalStart || !originalEnd) return;
        applyEventTimeChange({
            data: { ...appointment, kind: 'appointment' as const },
            eventId: String(appointment.id),
            mode: nextStart.getTime() === originalStart.getTime() ? 'resize-end' : 'move',
            start: nextStart,
            end: nextEnd,
            originalStart,
            originalEnd,
            blocked: false,
        });
    };

    // ── Context-menu financial / session quick actions ───────────────────────
    // Lazily-loaded data keyed by patient/appointment, populated the first time an
    // appointment's context menu is opened (see requestAppointmentMenuData).
    const [patientQuotesMap, setPatientQuotesMap] = React.useState<Record<string, Quote[]>>({});
    const [patientInvoicesMap, setPatientInvoicesMap] = React.useState<Record<string, Invoice[]>>({});
    const menuDataRequestedRef = React.useRef<Set<string>>(new Set());

    const ensurePatientQuotes = React.useCallback(async (patientId: string) => {
        if (!patientId || patientQuotesMap[patientId]) return;
        try {
            const data = await api.get(API_ROUTES.USER_QUOTES, { user_id: patientId });
            const raw = Array.isArray(data) ? data : (data.user_quotes || data.data || data.result || []);
            const quotes: Quote[] = raw.map((q: any) => ({
                id: String(q.id),
                doc_no: q.doc_no || q.quote_doc_no || '',
                total: Number(q.total || 0),
                currency: q.currency || getClinicCurrency(),
                status: q.status || 'draft',
                createdAt: q.created_at || q.createdAt || '',
            } as Quote));
            setPatientQuotesMap((prev) => ({ ...prev, [patientId]: quotes }));
        } catch {
            setPatientQuotesMap((prev) => ({ ...prev, [patientId]: [] }));
        }
    }, [patientQuotesMap]);

    const ensurePatientInvoices = React.useCallback(async (patientId: string) => {
        if (!patientId || patientInvoicesMap[patientId]) return;
        try {
            const data = await api.get(API_ROUTES.USER_INVOICES, { user_id: patientId });
            const raw = Array.isArray(data) ? data : (data.invoices || data.data || data.result || []);
            const invoices: Invoice[] = raw.map((inv: any) => ({
                id: String(inv.id),
                invoice_ref: inv.invoice_ref || '',
                doc_no: inv.doc_no || inv.invoice_doc_no || '',
                invoice_doc_no: inv.invoice_doc_no || inv.doc_no || '',
                order_id: String(inv.order_id || ''),
                quote_id: String(inv.quote_id || ''),
                user_id: String(inv.user_id || ''),
                user_name: inv.user_name || '',
                total: Number(inv.total || 0),
                currency: inv.currency || getClinicCurrency(),
                status: inv.status || 'draft',
                payment_status: inv.payment_state || inv.payment_status || 'unpaid',
                paid_amount: Number(inv.paid_amount || 0),
                type: inv.type || 'invoice',
                createdAt: inv.created_at || inv.createdAt || '',
                updatedAt: inv.updated_at || inv.updatedAt || '',
            } as Invoice));
            setPatientInvoicesMap((prev) => ({ ...prev, [patientId]: invoices }));
        } catch {
            setPatientInvoicesMap((prev) => ({ ...prev, [patientId]: [] }));
        }
    }, [patientInvoicesMap]);

    const ensureSessionInfo = React.useCallback(async (appointment: Appointment) => {
        if (!appointment.patientId || sessionExistsMap[appointment.id] !== undefined) return;
        try {
            const data = await api.get(API_ROUTES.CLINIC_HISTORY.PATIENT_SESSIONS, { user_id: appointment.patientId });
            const sessions: any[] = Array.isArray(data) ? data : (data.patient_sessions || data.data || []);
            // One fetch covers the patient: flag every appointment that already has a session.
            const withSession = new Set(
                sessions
                    .map((s: any) => (s?.appointment_id ?? s?.appointmentId ?? s?.appointmentid)?.toString())
                    .filter(Boolean),
            );
            setSessionExistsMap((prev) => {
                const next = { ...prev };
                withSession.forEach((id) => { next[id as string] = true; });
                if (next[appointment.id] === undefined) next[appointment.id] = false;
                return next;
            });
        } catch {
            /* leave undefined so it can be retried */
        }
    }, [sessionExistsMap]);

    // Called from the context menu render path (only runs when a menu actually opens,
    // since Radix mounts the content lazily). Defers fetches to avoid setState-in-render.
    const requestAppointmentMenuData = React.useCallback((appointment: Appointment) => {
        if (menuDataRequestedRef.current.has(appointment.id)) return;
        menuDataRequestedRef.current.add(appointment.id);
        queueMicrotask(() => {
            ensureSessionInfo(appointment);
            if (appointment.patientId) {
                ensurePatientQuotes(appointment.patientId);
                ensurePatientInvoices(appointment.patientId);
            }
        });
    }, [ensureSessionInfo, ensurePatientQuotes, ensurePatientInvoices]);

    const linkQuoteAction = useKeyedAsyncAction(
        async (appointment: Appointment, quote: Quote | null) => {
            const updated = await reassignAppointmentField(appointment, {
                quote: quote ? { id: quote.id, doc_no: quote.doc_no } : null,
            });
            setAppointments((prev) => prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)));
            setSelectedAppointment((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
            refreshCalendarDataRef.current();
            return quote;
        },
        {
            onSuccess: (quote) => {
                toast({ title: quote ? tToasts('quoteLinked') : tToasts('quoteUnlinked') });
            },
            onError: (error) => {
                toast({ variant: 'destructive', title: tToasts('error'), description: describeError(error, tToasts('unexpectedError')) });
            },
            showErrorToast: false,
        },
    );

    const handleLinkQuote = (appointment: Appointment, quote: Quote | null) => {
        void linkQuoteAction.run(appointment.id, appointment, quote);
    };

    const isLinkQuotePending = (appointment: Appointment) => linkQuoteAction.isPending(appointment.id);

    const linkInvoiceAction = useKeyedAsyncAction(
        async (appointment: Appointment, invoice: Invoice) => {
            // `propagateErrors`: acá el vínculo es la acción del usuario y la UI no
            // puede confirmar un link que en realidad falló.
            await linkInvoiceToAppointment(invoice.id, appointment.id, { propagateErrors: true });
            setAppointments((prev) => prev.map((a) => (a.id === appointment.id ? { ...a, invoice_id: invoice.id } : a)));
            setSelectedAppointment((prev) => (prev && prev.id === appointment.id ? { ...prev, invoice_id: invoice.id } : prev));
            refreshCalendarDataRef.current();
            return invoice;
        },
        {
            onSuccess: () => {
                toast({ title: tToasts('invoiceLinked') });
            },
            onError: (error) => {
                toast({ variant: 'destructive', title: tToasts('error'), description: describeError(error, tToasts('unexpectedError')) });
            },
            showErrorToast: false,
        },
    );

    const handleLinkInvoice = (appointment: Appointment, invoice: Invoice) => {
        void linkInvoiceAction.run(appointment.id, appointment, invoice);
    };

    const isLinkInvoicePending = (appointment: Appointment) => linkInvoiceAction.isPending(appointment.id);

    // Opens the global Cobro Rápido wizard with whatever the appointment already
    // has (invoice → quote → services), mirroring the detail panel behavior.
    const handleQuickBillFromContext = React.useCallback((appointment: Appointment) => {
        if (!appointment.patientId) return;
        const base = { patientId: appointment.patientId, patientName: appointment.patientName, isSales: true, appointmentId: appointment.id };
        if (appointment.invoice_id) {
            openBillingWizard({ ...base, invoiceId: String(appointment.invoice_id) }, () => refreshCalendarDataRef.current());
        } else if (appointment.quote_id) {
            openBillingWizard({ ...base, quoteId: String(appointment.quote_id) }, () => refreshCalendarDataRef.current());
        } else {
            // Con el índice: una cita puede llevar el mismo servicio dos veces.
            const preloadedItems = (appointment.services || []).map((svc, index) => ({
                tempId: `${svc.id}-${index}`,
                service_id: svc.id,
                service_name: svc.name,
                unit_price: svc.price || 0,
                quantity: 1,
                total: svc.price || 0,
            }));
            openBillingWizard({ ...base, appointmentDate: appointment.date, preloadedItems: preloadedItems.length > 0 ? preloadedItems : undefined }, () => refreshCalendarDataRef.current());
        }
    }, [openBillingWizard]);

    const handleCancel = (appointment: Appointment) => {
        setDeletingAppointment(appointment);
        setIsDeleteAlertOpen(true);
    };

    const completeAppointmentWithDocumentCheck = useCompleteAppointmentWithDocumentCheck();
    const { updateStatus, isUpdating: isUpdatingAppointmentStatus } = useAppointmentStatus({
        onSuccess: (appt, newStatus, extra) => {
            const patch = {
                status: newStatus,
                cancellation_reason: extra?.cancellation_reason ?? null,
                cancellation_note: extra?.cancellation_note ?? null,
            };

            // Optimistic update so the UI feels instant; the next refresh confirms.
            setAppointments((prev) =>
                prev.map((a) => (a.id === appt.id ? { ...a, ...patch } : a)),
            );
            setSelectedAppointment((prev) =>
                prev && prev.id === appt.id ? { ...prev, ...patch } : prev,
            );
        },
    });

    const handleStatusChange = React.useCallback(
        (
            appointment: Appointment,
            newStatus: AppointmentStatus,
            extra?: { cancellation_reason?: import('@/lib/types').CancellationReason; cancellation_note?: string },
        ) => {
            updateStatus({ appointment, newStatus, ...extra });
        },
        [updateStatus],
    );

    // Soft-delete: flips the appointment's status to 'deleted' on the backend
    // (excluded from future fetches) and removes it from the calendar immediately.
    const runSoftDelete = React.useCallback(async (appointment: Appointment) => {
        try {
            const response = await api.post(API_ROUTES.APPOINTMENTS_UPDATE_STATUS, {
                appointment_id: appointment.id,
                google_event_id: appointment.googleEventId,
                calendar_source_id: appointment.calendar_source_id,
                status: 'deleted',
            }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
            const result = Array.isArray(response) ? response[0] : response;
            if (result?.error || (result?.code && result.code >= 400)) {
                throw new Error(result?.message || 'Failed to delete appointment');
            }
            setAppointments((prev) => prev.filter((a) => a.id !== appointment.id));
            setIsDetailViewOpen(false);
            setSelectedAppointment(null);
            // El diálogo de confirmación se cierra recién acá (ya no se cierra
            // solo al hacer clic): si el borrado falla, el usuario mantiene el
            // contexto y ve el toast de error.
            setSoftDeleteTarget(null);
            toast({ title: tToasts('appointmentDeleted'), description: tToasts('appointmentDeletedDesc') });
            return true;
        } catch (error) {
            toast({
                variant: 'destructive',
                title: tToasts('error'),
                description: describeError(error, tToasts('failedDelete')),
            });
            return false;
        }
    }, [toast, tToasts, describeError]);

    // Bloqueo síncrono del borrado suave (menú contextual y panel de detalle).
    const softDelete = useAsyncAction<[Appointment], boolean>(runSoftDelete, { showErrorToast: false });
    const handleSoftDelete = softDelete.run;
    const isSoftDeleting = softDelete.isPending;

    const [pendingCancellation, setPendingCancellation] = React.useState<Appointment | null>(null);
    const handleRequestCustomCancellation = React.useCallback((appointment: Appointment) => {
        setPendingCancellation(appointment);
    }, []);
    const handleConfirmCustomCancellation = React.useCallback((note: string) => {
        if (!pendingCancellation) return;
        updateStatus({
            appointment: pendingCancellation,
            newStatus: 'cancelled',
            cancellation_reason: 'other',
            cancellation_note: note,
        });
        setPendingCancellation(null);
    }, [pendingCancellation, updateStatus, user]);

    // Clinic Session Handlers
    const handleOpenClinicSession = async (appointment: Appointment) => {
        setClinicSessionAppointment(appointment);
        setLinkedSession(null);

        const tasks: Promise<any>[] = [loadLinkedSession(appointment)];

        if (appointment.quote_id) {
            tasks.push(
                getQuoteItems(appointment.quote_id)
                    .then((items) => setQuoteItems(items))
                    .catch((error) => {
                        console.error('Error al cargar ítems del presupuesto:', error);
                        setQuoteItems([]);
                        toast({
                            variant: 'destructive',
                            title: tToasts('errorLoadingQuoteItems'),
                            description: tToasts('errorLoadingQuoteItemsDesc'),
                        });
                    })
            );
        } else {
            setQuoteItems([]);
        }

        await Promise.all(tasks);
        setIsClinicSessionOpen(true);
    };

    const handleSaveClinicSession = async (data: ClinicSessionFormData) => {
        if (!clinicSessionAppointment?.patientId) {
            toast({
                variant: 'destructive',
                title: t('toasts.errorCreatingSession'),
                description: t('toasts.patientIdRequired'),
            });
            return;
        }

        try {
            const sessionData = {
                ...data,
                appointment_id: clinicSessionAppointment.id,
                quote_id: clinicSessionAppointment.quote_id,
            };

            if (data.sesion_id) {
                await updateSession(
                    data.sesion_id,
                    clinicSessionAppointment.patientId,
                    sessionData,
                    data.archivos_adjuntos,
                    data.deletedAttachmentIds,
                );
                toast({ title: t('toasts.sessionUpdated') });
            } else {
                await createSession(clinicSessionAppointment.patientId, sessionData, data.archivos_adjuntos);
                const markCompleted = () => {
                    setAppointments((prev) =>
                        prev.map((appointment) =>
                            appointment.id === clinicSessionAppointment.id
                                ? { ...appointment, status: 'completed' }
                                : appointment,
                        ),
                    );
                    setSelectedAppointment((prev) =>
                        prev && prev.id === clinicSessionAppointment.id
                            ? { ...prev, status: 'completed' }
                            : prev,
                    );
                };
                // Si el paciente no tiene el documento que exige ese estado, la sesión queda guardada y la
                // cita no cambia hasta que se cargue el documento desde el aviso (ahí se completa sola).
                if (
                    clinicSessionAppointment.status !== 'completed' &&
                    (await completeAppointmentWithDocumentCheck(clinicSessionAppointment, markCompleted))
                ) {
                    markCompleted();
                }
                toast({ title: t('toasts.sessionCreated'), description: t('toasts.sessionCreatedDesc') });
            }

            // The appointment now has a session → next context-menu open says "Edit".
            setSessionExistsMap((prev) => ({ ...prev, [clinicSessionAppointment.id]: true }));
            setIsClinicSessionOpen(false);
            setClinicSessionAppointment(null);
            loadLinkedSession(clinicSessionAppointment);
        } catch (error) {
            toast({
                variant: 'destructive',
                title: t('toasts.errorCreatingSession'),
                description: describeError(error, t('toasts.errorCreatingSessionDesc')),
            });
            throw error;
        }
    };

    const appointmentColumns: ColumnDef<Appointment>[] = React.useMemo(
        () => getAppointmentColumns({ t: tColumns, tStatus, tReschedule, onEdit: handleEdit, onCancel: handleCancel, onReschedule: handleReschedule, onStatusChange: handleStatusChange, onRequestCustomCancellation: handleRequestCustomCancellation }),
        [tColumns, tStatus, tReschedule, handleStatusChange, handleRequestCustomCancellation],
    );

    const loadAppointments = React.useCallback(async () => {
        if (!fetchRange || !fetchRange.start || !fetchRange.end || !isValid(fetchRange.start) || !isValid(fetchRange.end) || calendars.length === 0) {
            return;
        }

        // Dos cargas concurrentes (cambio de rango + refresco por SSE, por ejemplo)
        // pueden resolver fuera de orden y dejar ganando a la vieja. Solo la última
        // lanzada tiene derecho a escribir el estado.
        const requestId = ++loadAppointmentsRequestIdRef.current;
        setIsRefreshing(true);
        try {
            const [fetchedAppointments, fetchedReminders] = await Promise.all([
                getAppointments(fetchCalendarIds, fetchRange.start, fetchRange.end, calendars, services, doctors, t, colorSourcesFor),
                getReminders(fetchRange.start, fetchRange.end, user?.id),
            ]);
            if (requestId !== loadAppointmentsRequestIdRef.current) return;
            // Defensive: exclude soft-deleted appointments (the backend also excludes them).
            setAppointments(fetchedAppointments.filter((a) => (a.status as string) !== 'deleted'));
            setReminders(fetchedReminders);
            setAppointmentsError(false);
            setLoadedRange({ start: fetchRange.start, end: fetchRange.end });
        } catch {
            // Error ≠ vacío: se conservan las citas ya cargadas y se avisa con
            // "Reintentar" (el detalle ya quedó en consola desde los fetchers).
            if (requestId === loadAppointmentsRequestIdRef.current) setAppointmentsError(true);
        } finally {
            if (requestId === loadAppointmentsRequestIdRef.current) setIsRefreshing(false);
        }
    }, [fetchCalendarIds, fetchRange, calendars, services, doctors, t, colorSourcesFor, user?.id]);

    const forceRefresh = React.useCallback(() => {
        loadAppointments();
    }, [loadAppointments]);

    React.useEffect(() => { refreshCalendarDataRef.current = forceRefresh; }, [forceRefresh]);

    // ── Patch en vivo del calendario (evento `clinic:calendar:patch`) ─────────
    // Espejo de `appointments` en un ref para que el handler (invocado desde un
    // evento DOM, no en render) lea el estado actual sin re-suscribirse.
    const appointmentsRef = React.useRef<Appointment[]>([]);
    React.useEffect(() => { appointmentsRef.current = appointments; }, [appointments]);
    // id de cita → epoch de su último `updated_at` aplicado. Descarta eventos
    // viejos, reordenados o el eco de una mutación local ya reflejada.
    const patchSeenRef = React.useRef<Map<string, number>>(new Map());

    const applyCalendarPatch = React.useCallback((events: CalendarChangePayload[]) => {
        const debug = (() => {
            try { return typeof window !== 'undefined' && !!window.localStorage.getItem('debug:calendar-patch'); }
            catch { return false; }
        })();
        if (debug) console.debug('[calendar-patch] recibidos', events);

        // Datos base aún cargando o rango inválido: recarga completa (más barato
        // que intentar mapear sin `calendars`/`services`/`doctors`).
        if (isDataLoading || calendars.length === 0 || !fetchRange) {
            forceRefresh();
            return;
        }
        const visibleIds = fetchCalendarIds.filter(Boolean);
        let list = appointmentsRef.current;
        let changed = false;
        let needFullRefresh = false;

        for (const ev of events) {
            const id = String(ev.appointment_id ?? ev.id ?? '');
            if (!id) continue;

            // Guardia anti-desorden: sólo se descarta un evento si es
            // ESTRICTAMENTE más viejo que el último aplicado para esa cita. Si el
            // `updated_at` viene igual (o no viene, o no cambia entre ediciones)
            // el evento se aplica igual — el merge es idempotente. Antes usaba
            // `>=` y eso dejaba la cita "congelada" tras la primera edición.
            const uaNum = Date.parse(String(ev.updated_at ?? ''));
            if (!Number.isNaN(uaNum)) {
                const seen = patchSeenRef.current.get(id);
                if (seen != null && seen > uaNum) {
                    if (debug) console.debug('[calendar-patch] descartado (más viejo)', id, ev.updated_at);
                    continue;
                }
                if (patchSeenRef.current.size > 500) patchSeenRef.current.clear();
                patchSeenRef.current.set(id, Math.max(seen ?? 0, uaNum));
            }

            // Reagendamiento: la fila vieja quedó `cancelled` sin evento propio.
            const originalId = ev.original_appointment_id != null ? String(ev.original_appointment_id) : '';
            if (originalId && originalId !== id && list.some((a) => a.id === originalId)) {
                list = list.filter((a) => a.id !== originalId);
                changed = true;
            }

            // Baja definitiva (borrado, o lado viejo de una movida entre agendas
            // que deja la fila en `deleted`).
            if (ev.action === 'deleted' || ev.status === 'deleted') {
                if (list.some((a) => a.id === id)) { list = list.filter((a) => a.id !== id); changed = true; }
                continue;
            }

            const mapped = mapApiAppointmentRow(normalizePatchRow(ev), calendars, services, doctors, t, colorSourcesFor);
            if (!mapped) {
                if (debug) console.debug('[calendar-patch] mapApiAppointmentRow devolvió null → recarga', ev);
                needFullRefresh = true;
                continue;
            }

            // ¿La cita (ya con su estado nuevo) sigue entrando en el rango y en
            // alguna de las agendas visibles? Si no, se saca de la grilla.
            const start = parseISO(String(mapped.start?.dateTime ?? '').replace(/Z$/, ''));
            const inRange = isValid(start) && start >= fetchRange.start && start <= fetchRange.end;
            const inView = visibleIds.length === 0 || visibleIds.includes(mapped.calendar_source_id ?? '');
            if (!inRange || !inView) {
                if (debug) console.debug('[calendar-patch] fuera de rango/agenda', { id, inRange, inView, start: mapped.start?.dateTime });
                if (list.some((a) => a.id === id)) { list = list.filter((a) => a.id !== id); changed = true; }
                continue;
            }

            const existing = list.find((a) => a.id === id);
            if (!existing) {
                list = [...list, mapped];
            } else {
                list = list.map((a) => (a.id === id ? mergePatchedAppointment(a, mapped, ev) : a));
            }
            changed = true;
        }

        if (changed) {
            appointmentsRef.current = list;
            setAppointments(list);
        }
        if (debug) console.debug('[calendar-patch] resultado', { changed, needFullRefresh, total: list.length });
        if (needFullRefresh) forceRefresh();
    }, [isDataLoading, calendars, services, doctors, t, colorSourcesFor, fetchRange, fetchCalendarIds, forceRefresh]);

    const applyCalendarPatchRef = React.useRef(applyCalendarPatch);
    React.useEffect(() => { applyCalendarPatchRef.current = applyCalendarPatch; }, [applyCalendarPatch]);

    // id de nota/recordatorio → epoch de su último `updated_at` aplicado. Mismo
    // criterio anti-desorden que `patchSeenRef`, pero separado porque comparte
    // el mismo lote de eventos con las citas (discriminado por `item_type`).
    const reminderPatchSeenRef = React.useRef<Map<string, number>>(new Map());

    const applyReminderPatch = React.useCallback((events: CalendarChangePayload[]) => {
        setReminders((prev) => {
            let list = prev;
            let changed = false;
            for (const ev of events) {
                const id = String(ev.reminder_id ?? ev.id ?? '');
                if (!id) continue;

                const uaNum = Date.parse(String(ev.updated_at ?? ''));
                if (!Number.isNaN(uaNum)) {
                    const seen = reminderPatchSeenRef.current.get(id);
                    if (seen != null && seen > uaNum) continue;
                    if (reminderPatchSeenRef.current.size > 500) reminderPatchSeenRef.current.clear();
                    reminderPatchSeenRef.current.set(id, Math.max(seen ?? 0, uaNum));
                }

                if (ev.action === 'deleted') {
                    if (list.some((r) => r.id === id)) { list = list.filter((r) => r.id !== id); changed = true; }
                    continue;
                }

                const mapped = normalizeReminder(ev as Record<string, unknown>);
                if (!mapped) continue;
                // Defensa extra: un ítem `personal` sólo debería llegar dirigido a su
                // autor (el backend lo apunta por `user_ids`, no por canal), pero se
                // filtra igual por si el visor cambia de usuario sin recargar.
                if (!canManageReminder(mapped, user?.id)) continue;

                const exists = list.some((r) => r.id === id);
                list = exists ? list.map((r) => (r.id === id ? mapped : r)) : [...list, mapped];
                changed = true;
            }
            return changed ? list : prev;
        });
    }, [user?.id]);

    const applyReminderPatchRef = React.useRef(applyReminderPatch);
    React.useEffect(() => { applyReminderPatchRef.current = applyReminderPatch; }, [applyReminderPatch]);

    const [isQuickQuoteOpen, setIsQuickQuoteOpen] = React.useState(false);
    const [quickQuotePatient, setQuickQuotePatient] = React.useState<UserType | null>(null);
    const [quickQuoteInitialItems, setQuickQuoteInitialItems] = React.useState<SessionPreloadedService[] | undefined>();
    // notifId pendiente: se usa para marcar la acción en el contexto de notificaciones
    // solo cuando el guardado del formulario es exitoso (no al abrir el dialog).
    const [pendingQuoteNotifId, setPendingQuoteNotifId] = React.useState<string | undefined>();
    const [isInvoiceFormOpen, setIsInvoiceFormOpen] = React.useState(false);
    const [invoicePatient, setInvoicePatient] = React.useState<UserType | null>(null);
    const [invoiceInitialItems, setInvoiceInitialItems] = React.useState<SessionPreloadedService[] | undefined>();
    const [pendingInvoiceNotifId, setPendingInvoiceNotifId] = React.useState<string | undefined>();
    const [pendingScheduleNotifId, setPendingScheduleNotifId] = React.useState<string | undefined>();
    const [scheduleNextResolvedServices, setScheduleNextResolvedServices] = React.useState<Service[] | undefined>();
    // Deferred open for the "schedule next appointment" deep-link: whether it targets
    // the full dialog (invoke) or the simplified inline card (custom) depends on the
    // calendar mode, which is only known once getCalendarSettings() resolves.
    const [pendingScheduleOpen, setPendingScheduleOpen] = React.useState(false);
    const scheduleDraftRunRef = React.useRef(0);

    // Quote/invoice creation dialogs preloaded with the appointment's patient +
    // services; the freshly created document is linked back to the appointment.
    const [quoteLinkTarget, setQuoteLinkTarget] = React.useState<Appointment | null>(null);
    const [invoiceLinkTarget, setInvoiceLinkTarget] = React.useState<Appointment | null>(null);

    const appointmentServiceItems = React.useCallback((appointment: Appointment): SessionPreloadedService[] => (
        (appointment.services || []).map((svc) => ({
            service_id: svc.id,
            service_name: svc.name,
            unit_price: svc.price || 0,
            quantity: 1,
            is_for_next_session: false,
            numero_diente: null,
        }))
    ), []);

    const handleCreateQuoteForAppointment = React.useCallback((appointment: Appointment) => {
        if (!appointment.patientId) return;
        setQuoteLinkTarget(appointment);
        setQuickQuotePatient({ id: appointment.patientId, name: appointment.patientName, email: appointment.patientEmail || '', phone_number: appointment.patientPhone || '', is_active: true, avatar: '' } as UserType);
        setQuickQuoteInitialItems(appointmentServiceItems(appointment));
        setIsQuickQuoteOpen(true);
    }, [appointmentServiceItems]);

    const handleCreateInvoiceForAppointment = React.useCallback((appointment: Appointment) => {
        if (!appointment.patientId) return;
        setInvoiceLinkTarget(appointment);
        setInvoicePatient({ id: appointment.patientId, name: appointment.patientName, email: appointment.patientEmail || '', phone_number: appointment.patientPhone || '', is_active: true, avatar: '' } as UserType);
        setInvoiceInitialItems(appointmentServiceItems(appointment));
        setIsInvoiceFormOpen(true);
    }, [appointmentServiceItems]);

    // ── Notification deep-link handlers ───────────────────────────────────────
    /**
     * Enriches preloaded AI service items with prices from the loaded services catalog.
     * AI treatments only carry service_id/name — prices must come from the catalog.
     */
    const enrichItemsWithPrices = React.useCallback(async (items?: SessionPreloadedService[]): Promise<SessionPreloadedService[] | undefined> => {
        if (!items || items.length === 0) return undefined;
        const ids = items.map(i => i.service_id).filter((id): id is string => Boolean(id));
        const catalogItems = await fetchServicesByIds(ids);
        return items.map(item => {
            const catalogService = catalogItems.find(s => String(s.id) === String(item.service_id));
            return {
                ...item,
                unit_price: catalogService?.price ?? item.unit_price,
                service_name: catalogService?.name ?? item.service_name,
            };
        });
    }, []);

    const handleNotifQuote = React.useCallback(async (patientId: string, patientName: string, items?: SessionPreloadedService[], notifId?: string) => {
        setQuickQuotePatient({ id: patientId, name: patientName, email: '', phone_number: '', is_active: true, avatar: '' } as UserType);
        // Si falla el enriquecido, el diálogo igual abre con lo que trajo la
        // notificación (sin precios) en vez de quedar en un rechazo sin manejar.
        try {
            setQuickQuoteInitialItems(await enrichItemsWithPrices(items));
        } catch {
            setQuickQuoteInitialItems(items);
        }
        setPendingQuoteNotifId(notifId);
        setIsQuickQuoteOpen(true);
    }, [enrichItemsWithPrices]);

    const handleNotifSchedule = React.useCallback((
        patientId: string,
        patientName: string,
        date?: string,
        doctorId?: string,
        doctorName?: string,
        items?: SessionPreloadedService[],
        quoteId?: string,
        calendarId?: string,
        notifId?: string,
    ) => {
        // La apertura se difiere: en modo personalizado va a la tarjeta simplificada
        // y en modo invoke al dialog completo, y el modo aún no está cargado aquí.
        setScheduleNextData({ patientId, patientName, date, doctorId, doctorName, services: items, quoteId, calendarId, notifId });
        setPendingScheduleOpen(true);
    }, []);

    const handleNotifInvoice = React.useCallback(async (patientId: string, patientName: string, items?: SessionPreloadedService[], notifId?: string) => {
        setInvoicePatient({ id: patientId, name: patientName, email: '', phone_number: '', is_active: true, avatar: '' } as UserType);
        try {
            setInvoiceInitialItems(await enrichItemsWithPrices(items));
        } catch {
            setInvoiceInitialItems(items);
        }
        setPendingInvoiceNotifId(notifId);
        setIsInvoiceFormOpen(true);
    }, [enrichItemsWithPrices]);

    // Fetch the catalog services for the AI-detected IDs whenever scheduleNextData changes.
    React.useEffect(() => {
        const ids = scheduleNextData?.services
            ?.map(s => s.service_id)
            .filter((id): id is string => Boolean(id));
        if (!ids || ids.length === 0) {
            setScheduleNextResolvedServices(undefined);
            return;
        }
        fetchServicesByIds(ids).then(items => {
            setScheduleNextResolvedServices(items.length > 0 ? items : undefined);
        }).catch(() => setScheduleNextResolvedServices(undefined));
    }, [scheduleNextData]);

    // Resolved initialData for the "schedule next" dialog — memoized to avoid a new
    // object reference on every render while the dialog is open.
    const scheduleNextInitialData = React.useMemo(() => {
        if (!scheduleNextData) return undefined;
        const doctor = scheduleNextData.doctorId
            ? (doctors.find(d => String(d.id) === scheduleNextData.doctorId) ?? null)
            : null;
        const calendar = scheduleNextData.calendarId
            ? (calendars.find(c => String(c.id) === scheduleNextData.calendarId) ?? null)
            : null;
        const quote: Quote | null = scheduleNextData.quoteId
            ? {
                id: scheduleNextData.quoteId,
                user_id: scheduleNextData.patientId,
                total: 0,
                status: 'draft',
                payment_status: 'unpaid',
                billing_status: 'not_invoiced',
                createdAt: '',
            }
            : null;
        return {
            user: { id: scheduleNextData.patientId, name: scheduleNextData.patientName } as UserType,
            date: scheduleNextData.date,
            doctor,
            calendar,
            services: scheduleNextResolvedServices,
            quote,
        };
    }, [scheduleNextData, doctors, calendars, scheduleNextResolvedServices]);

    // Modo personalizado: la notificación "agendar próxima cita" abre la tarjeta
    // simplificada en vez del dialog completo, con la misma pre-carga.
    const openInlineDraftFromNotifSchedule = React.useCallback(async (data: NonNullable<typeof scheduleNextData>) => {
        const runId = ++scheduleDraftRunRef.current;
        const serviceIds = (data.services ?? [])
            .map((s) => s.service_id)
            .filter((id): id is string => Boolean(id));
        let draftServices: Service[] = [];
        if (serviceIds.length > 0) {
            // Resolver contra el catálogo ya en memoria; solo pedir a la API si algún
            // id detectado por la IA quedó fuera de la página cargada.
            const idSet = new Set(serviceIds.map(String));
            const local = services.filter((s) => idSet.has(String(s.id)));
            draftServices = local.length === idSet.size
                ? local
                : await fetchServicesByIds(serviceIds).catch(() => local);
        }
        if (scheduleDraftRunRef.current !== runId) return; // reemplazado por otra notificación

        const doctor = (data.doctorId ? (doctors.find(d => String(d.id) === String(data.doctorId)) ?? null) : null) ?? getSoleDoctor(doctors);
        const calendar = (data.calendarId ? (calendars.find(c => String(c.id) === String(data.calendarId)) ?? null) : null) ?? findDoctorCalendar(doctor, calendars);
        const totalDuration = draftServices.reduce((acc, s) => acc + ((s as any).duration_minutes || 0), 0);

        setEditingAppointment(null);
        setInlineDraft(createInlineDraftState({
            date: parseNotifScheduleDate(data.date),
            context: calendar ? { groupBy: 'calendar', value: String(calendar.id) } : undefined,
            durationMin: totalDuration > 0 ? totalDuration : newAppointmentMinutes,
            patient: { id: data.patientId, name: data.patientName, email: '', phone_number: '', is_active: true, avatar: '' } as UserType,
            services: draftServices,
            doctor,
            calendar,
            notes: '',
            summary: '',
            quoteId: data.quoteId,
            notifId: data.notifId,
        }));
    }, [services, doctors, calendars, newAppointmentMinutes]);

    // El deep-link se dispara al montar, antes de que getCalendarSettings() resuelva,
    // así que la apertura espera a conocer el modo. Se consume una sola vez.
    React.useEffect(() => {
        if (!pendingScheduleOpen || isDataLoading || !scheduleNextData) return;
        setPendingScheduleOpen(false);
        if (isCustomMode) {
            void openInlineDraftFromNotifSchedule(scheduleNextData);
            // El initialData del dialog no debe seguir apuntando a este payload.
            setScheduleNextData(null);
            return;
        }
        setPendingScheduleNotifId(scheduleNextData.notifId);
        setCreateOpen(true);
    }, [pendingScheduleOpen, isDataLoading, isCustomMode, scheduleNextData, openInlineDraftFromNotifSchedule]);
    // ─────────────────────────────────────────────────────────────────────────

    const loadInitialData = React.useCallback(async () => {
        setIsDataLoading(true);
        setInitialLoadError(false);
        try {
            // allSettled: si falla un pedido (p. ej. doctores) se conserva lo que sí
            // llegó y la grilla sigue funcionando. Solo la falta de agendas o de
            // settings deja la vista inutilizable y muestra el error con reintento.
            const [calendarsResult, servicesResult, doctorsResult, settingsResult, sedesResult] = await Promise.allSettled([
                getCalendars(),
                getServices(),
                getDoctors(),
                getCalendarSettings(),
                getSedes(),
            ]);
            const fetchedCalendars = calendarsResult.status === 'fulfilled' ? calendarsResult.value : [];
            const fetchedServices = servicesResult.status === 'fulfilled' ? servicesResult.value : [];
            const fetchedDoctors = doctorsResult.status === 'fulfilled' ? doctorsResult.value : [];
            const fetchedSedes = sedesResult.status === 'fulfilled' ? sedesResult.value : [];
            const fetchedSettings = settingsResult.status === 'fulfilled' ? settingsResult.value : null;

            if (calendarsResult.status === 'rejected' || settingsResult.status === 'rejected') {
                setInitialLoadError(true);
            }

            setCalendars(fetchedCalendars);
            setSedes(fetchedSedes);
            setServices(fetchedServices);
            setDoctors(fetchedDoctors);

            if (fetchedSettings) handleSettingsChange(fetchedSettings);

            const doctorIds = fetchedDoctors.map(d => d.id).filter(Boolean);
            const serviceMap = await getUsersServicesBatch(doctorIds);
            setDoctorServiceMap(serviceMap);

            setDoctorCalendarMap(await getDoctorCalendarMap(fetchedCalendars));

            setSelectedDoctorIds(fetchedDoctors.map(d => d.id));
            // Honor the configured default branch (sede): show only its calendars by
            // default. Empty = all. prevSedeRef keeps the live-change effect from
            // re-applying this same selection right after load.
            const defaultSedeId = fetchedSettings?.default_sede || '';
            const initialCalendarIds = (defaultSedeId
                ? fetchedCalendars.filter(c => String(c.sede_id) === String(defaultSedeId))
                : fetchedCalendars
            ).map(c => c.id).filter(id => id);
            prevSedeRef.current = defaultSedeId;
            setSelectedCalendarIds(initialCalendarIds);
        } catch (error) {
            console.error('Failed to load initial appointments data:', error);
            setInitialLoadError(true);
        } finally {
            setIsDataLoading(false);
        }
    }, [handleSettingsChange]);

    // Moved doctor filtering to AppointmentFormDialog



    React.useEffect(() => {
        loadInitialData();
    }, [loadInitialData]);

    React.useEffect(() => {
        if (!isDataLoading && fetchRange) {
            loadAppointments();
        }
    }, [loadAppointments, fetchCalendarIds, fetchRange, isDataLoading]);

    // Silent calendar refresh when the notification system detects new events
    // (new appointments, status changes, completed sessions) or after a
    // notification action is taken from the panel while on this page.
    React.useEffect(() => {
        const handler = () => { if (!isDataLoading) forceRefresh(); };
        window.addEventListener('clinic:calendar:refresh', handler);
        return () => window.removeEventListener('clinic:calendar:refresh', handler);
    }, [forceRefresh, isDataLoading]);

    // Patch en vivo: lote de filas `calendar_changed` reemitido por
    // `useCalendarLiveRefresh`. Se aplica sobre `appointments` (o `reminders`,
    // según `item_type`) sin recargar.
    React.useEffect(() => {
        const handler = (e: Event) => {
            const detail = (e as CustomEvent<CalendarPatchEventDetail>).detail;
            if (!detail?.events?.length) return;
            const reminderEvents = detail.events.filter((ev) => ev.item_type === 'reminder');
            const appointmentEvents = detail.events.filter((ev) => ev.item_type !== 'reminder');
            if (appointmentEvents.length) applyCalendarPatchRef.current(appointmentEvents);
            if (reminderEvents.length) applyReminderPatchRef.current(reminderEvents);
        };
        window.addEventListener(CALENDAR_PATCH_EVENT, handler);
        return () => window.removeEventListener(CALENDAR_PATCH_EVENT, handler);
    }, []);

    // Editar un paciente (desde "Datos del paciente" en el menú de una cita, o desde
    // el sheet de detalle) no es un cambio de cita: no dispara `calendar_changed`.
    // Sin esto, tras cambiar el teléfono o el responsable del paciente, la agenda
    // seguía mostrando los datos viejos hasta el próximo refetch completo.
    React.useEffect(() => {
        if (!lastUpdatedPatient) return;
        let cancelled = false;
        (async () => {
            const responsibleContact = await resolveResponsibleContact(lastUpdatedPatient);
            if (cancelled) return;
            setAppointments((prev) => patchAppointmentsForPatient(prev, lastUpdatedPatient, responsibleContact));
            setSearchResults((prev) => patchAppointmentsForPatient(prev, lastUpdatedPatient, responsibleContact));
            // El panel lateral guarda su propia copia (`selectedAppointment`), igual
            // que hace cada acción de edición de cita — sin esto se queda con los
            // datos viejos hasta cerrarlo y reabrirlo.
            setSelectedAppointment((prev) => (prev
                ? patchAppointmentsForPatient([prev], lastUpdatedPatient, responsibleContact)[0]
                : prev));
            // La tarjeta inline (modo `custom`) guarda su propio paciente aparte —
            // "Datos del paciente" se abre justo desde ahí (`onEditPatient`) — así que
            // sin esto seguía mostrando el nombre viejo hasta cerrarla y reabrirla.
            setInlineDraft((prev) => (prev?.patient && prev.patient.id === lastUpdatedPatient.id
                ? { ...prev, patient: { ...prev.patient, ...lastUpdatedPatient } }
                : prev));
        })();
        return () => { cancelled = true; };
    }, [lastUpdatedPatient]);

    // Moved searches to AppointmentFormDialog


    // Moved checkAvailability to AppointmentFormDialog



    const handleSaveSuccess = () => {
        forceRefresh();
        setCreateOpen(false);
        setEditingAppointment(null);
        setSlotInitialData(null);
        if (pendingScheduleNotifId) {
            markSessionAction(pendingScheduleNotifId, 'schedule');
            setPendingScheduleNotifId(undefined);
        }
    };

    const runEventColorChange = async (eventData: (Appointment & { kind?: 'appointment' }) | (CalendarReminder & { kind?: 'reminder' }), colorId: string): Promise<boolean> => {
        const colorHex = colorMap.get(colorId);
        if (eventData.kind === 'reminder') {
            const color = colorHex || eventData.color || '#8b5cf6';
            setReminders((prev) => prev.map((item) => (
                item.id === eventData.id ? { ...item, color, updated_at: toLocalISOString(new Date()) } : item
            )));
            setSelectedReminder((prev) => (prev && prev.id === eventData.id ? { ...prev, color } : prev));
            try {
                const response = await api.post(API_ROUTES.REMINDERS_UPSERT, {
                    ...eventData,
                    color,
                    raise_alert: eventData.raise_alert ?? true,
                }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
                const result = Array.isArray(response) ? response[0] : response;
                if (result?.error || (result?.code && result.code >= 400)) {
                    throw new Error(result?.message || tReminders('errorDesc'));
                }
                const savedReminder = normalizeReminder(result?.reminder || result);
                if (savedReminder) {
                    setReminders((prev) => prev.map((item) => (item.id === eventData.id ? savedReminder : item)));
                    setSelectedReminder((prev) => (prev && prev.id === eventData.id ? savedReminder : prev));
                }
            } catch (error) {
                toast({
                    variant: 'destructive',
                    title: tReminders('error'),
                    description: describeError(error, tReminders('errorDesc')),
                });
                forceRefresh();
                return false;
            }
            return true;
        }

        const appointment = eventData as Appointment;

        // Optimistically update UI. Con una etiqueta el origen pasa a 'appointment': el
        // usuario acaba de elegirle color a esta cita, así que deja de heredar. "Sin
        // fondo" (colorId vacío) le saca el color propio y la cita vuelve a la cadena
        // servicio > doctor > calendario, que se resuelve acá igual que en el mapper
        // para no pintarla sin color hasta que llegue el refresco.
        const colorPatch = colorId
            ? { color: colorHex, colorId, colorSource: 'appointment' as const }
            : (() => {
                const service = services.find((s) =>
                    s.name === appointment.summary ||
                    (appointment.services ?? []).some((as) => String(as.id) === String(s.id)),
                );
                const doctor = doctors.find((d) => String(d.id) === String(appointment.doctorId));
                const calendar = calendars.find((c) => String(c.id) === String(appointment.calendar_source_id));
                const { color, colorSource } = resolveAppointmentColor({
                    serviceColor: service?.color,
                    doctorColor: doctor?.color,
                    calendarColor: getGoogleCalendarColorHex(calendar?.color),
                    sources: colorSourcesFor(String(appointment.calendar_source_id ?? '')),
                });
                return { color, colorId: '', colorSource };
            })();
        setAppointments(prev => prev.map(a => a.id === appointment.id ? { ...a, ...colorPatch } : a));
        setSelectedAppointment(prev => (prev && prev.id === appointment.id ? { ...prev, ...colorPatch } : prev));

        const payload = {
            appointment_id: appointment.id,
            google_event_id: appointment.googleEventId,
            calendar_source_id: appointment.calendar_source_id,
            color: colorId,
        };

        try {
            const responseData = await api.post(API_ROUTES.APPOINTMENTS_UPDATE_COLOR, payload, undefined, undefined, {
                timeoutMs: REQUEST_TIMEOUT_MS.mutation,
            });
            if (responseData.error || (responseData.code && responseData.code >= 400)) {
                throw new Error(responseData.message || 'Failed to update color');
            }

            toast({
                title: tToasts('colorUpdated'),
                description: tToasts('colorUpdatedDesc'),
            });
            forceRefresh(); // Re-fetch to confirm state
            return true;
        } catch (error) {
            toast({
                variant: 'destructive',
                title: tToasts('errorUpdatingColor'),
                description: describeError(error, tToasts('errorUpdatingColorDesc')),
            });
            // Revert optimistic update on failure
            forceRefresh();
            return false;
        }
    };

    // Bloqueo por evento para el cambio de color: dos selecciones rápidas de
    // etiquetas no compiten por el mismo upsert.
    const colorChangeAction = useKeyedAsyncAction(
        async (eventData: (Appointment & { kind?: 'appointment' }) | (CalendarReminder & { kind?: 'reminder' }), colorId: string) => {
            return runEventColorChange(eventData, colorId);
        },
        { showErrorToast: false },
    );

    const colorEventKey = (eventData: (Appointment & { kind?: 'appointment' }) | (CalendarReminder & { kind?: 'reminder' })) =>
        `${eventData.kind ?? 'appointment'}:${eventData.id}`;

    const handleEventColorChange = (eventData: (Appointment & { kind?: 'appointment' }) | (CalendarReminder & { kind?: 'reminder' }), colorId: string) => {
        void colorChangeAction.run(colorEventKey(eventData), eventData, colorId);
    };

    const isColorChangePending = (eventData: (Appointment & { kind?: 'appointment' }) | (CalendarReminder & { kind?: 'reminder' })) =>
        colorChangeAction.isPending(colorEventKey(eventData));

    const runCancelAppointment = async () => {
        if (!deletingAppointment) return;
        try {
            const responseData = await api.delete(API_ROUTES.APPOINTMENTS_DELETE, {
                appointment_id: deletingAppointment.id,
                google_event_id: deletingAppointment.googleEventId,
                calendar_source_id: deletingAppointment.calendar_source_id,
            }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
            const result = Array.isArray(responseData) ? responseData[0] : responseData;

            const isSuccess = !result.error && (result.code === 200 || result.success || result.message);

            if (isSuccess) {
                toast({
                    title: tToasts('appointmentCancelled'),
                    description: result.message || tToasts('appointmentCancelledDesc'),
                });
                setIsDeleteAlertOpen(false);
                setDeletingAppointment(null);
                forceRefresh();
            } else {
                const errorMessage = result.message || tToasts('failedDelete');
                throw new Error(errorMessage);
            }
        } catch (error) {
            toast({
                variant: 'destructive',
                title: tToasts('error'),
                description: describeError(error, tToasts('failedCancel')),
            });
        }
    };

    // Bloqueo síncrono del borrado duro: el diálogo se queda abierto hasta que
    // termina (o falla) y el botón muestra el spinner.
    const cancelAppointment = useAsyncAction<[], void>(runCancelAppointment, { showErrorToast: false });
    const isCancellingAppointment = cancelAppointment.isPending;

    const onDateChange = React.useCallback((newRange: { start: Date; end: Date }) => {
        // Ignora el re-aviso cuando el rango no cambió (p. ej. al "saltar" a una
        // fecha que ya está dentro de la vista actual desde el buscador): así no
        // se dispara un refetch que vacía la grilla un instante y hace que la
        // cita resaltada "desaparezca y vuelva".
        setFetchRange((prev) =>
            prev &&
            prev.start.getTime() === newRange.start.getTime() &&
            prev.end.getTime() === newRange.end.getTime()
                ? prev
                : newRange,
        );
    }, []);

    const calendarEvents = React.useMemo(() => {
        // El mapeo de la API rellena summary/service_name con este texto cuando
        // el evento no trae ninguno; en la etiqueta se ignora.
        const noneLabel = t('createDialog.none');
        const selectedDoctorIdSet = new Set(selectedDoctorIds.map(String));
        const selectedCalendarIdSet = new Set(selectedCalendarIds.map(String));
        const events = appointments
            .filter((appt) => {
                if (isBulkMode) return true;
                const id = String(appt.doctorId || '');
                if (!id) return true;
                return selectedDoctorIdSet.has(id);
            })
            .filter((appt) => {
                if (isBulkMode) return true;
                const id = String(appt.calendar_source_id || appt.calendar_id || '');
                if (!id) return true;
                return selectedCalendarIdSet.has(id);
            })
            .map(appt => {
                if (!appt.start?.dateTime || !appt.end?.dateTime) {
                    console.warn("Appointment missing start or end dateTime:", appt);
                    return null;
                }
                try {
                    const start = parseISO(appt.start.dateTime.replace(/Z$/, ''));
                    const end = parseISO(appt.end.dateTime.replace(/Z$/, ''));

                    if (!isValid(start) || !isValid(end)) {
                        console.error("Invalid start/end date for appointment", appt);
                        return null;
                    }

                    const matchedCalendar = calendars.find((calendar) => String(calendar.id) === String(appt.calendar_source_id));
                    // Preferencia "colorear por estado". Un color propio o de servicio es una
                    // decisión que alguien tomó sobre esa cita y no se pisa: ahí el estado va
                    // en una franja lateral. Heredar el color del doctor o del consultorio no
                    // lo es, así que esas citas sí se pintan enteras. `appt.color` queda
                    // intacto en los dos casos para el selector de color y el panel de detalle.
                    // Los estados en modo 'always' (calendar_mode de la matriz) pintan la
                    // card entera aunque la preferencia esté apagada o el color venga del
                    // servicio, del doctor o del consultorio, porque son los estados que hay
                    // que ver de un vistazo. La única excepción es la etiqueta de color
                    // elegida a mano sobre la cita: eso gana siempre y se ve al instante, sin
                    // esperar a que la cita pase al siguiente estado; el estado queda en la
                    // franja lateral.
                    const status = normalizeAppointmentStatus(appt.status);
                    const calendarStatusMatrix = (matchedCalendar && statusDisplayByCalendar[matchedCalendar.id]) || statusDisplayMatrix;
                    const display = resolveStatusDisplay(calendarStatusMatrix, status);
                    const { color: resolvedColor, statusColored, statusStripeColor } = resolveEventStatusColors({
                        status,
                        display,
                        colorSource: appt.colorSource,
                        color: appt.color,
                        colorByStatus,
                    });
                    return {
                        id: String(appt.id),
                        title: appt.summary || appt.service_name || 'Cita',
                        label: buildEventLabel(appt, start, eventLabelFormat, noneLabel),
                        start,
                        end,
                        doctorGroupId: appt.doctorId || undefined,
                        calendarGroupId: matchedCalendar?.id || appt.calendar_source_id || undefined,
                        data: { ...appt, kind: 'appointment' as const },
                        // Una cita completada, cancelada o ausente no se arrastra: puede
                        // tener sesión clínica y factura colgando. Mismo criterio que
                        // usa el hook de reprogramación.
                        locked: !canUpdateAppointments || !canReschedule(status),
                        color: resolvedColor,
                        statusColored,
                        statusStripeColor,
                        colorId: appt.colorId,
                    };
                } catch (e) {
                    console.error("Error parsing date/time for appointment", appt, e);
                    return null;
                }
            }).filter((event): event is NonNullable<typeof event> => event !== null);

        const reminderEvents = reminders
            .filter((reminder) => reminder.status !== 'cancelled')
            // Lo personal de otros no llega al calendario. Este filtro es la única fuente
            // de verdad: si un ítem se dibuja, el usuario puede gestionarlo.
            .filter((reminder) => canManageReminder(reminder, user?.id))
            .filter((reminder) => !reminder.calendar_id || selectedCalendarIdSet.has(String(reminder.calendar_id)))
            .map((reminder) => {
                const start = parseISO(reminder.start_datetime.replace(/Z$/, ''));
                const end = reminder.end_datetime ? parseISO(reminder.end_datetime.replace(/Z$/, '')) : start;
                if (!isValid(start) || !isValid(end)) return null;

                // Se muestra el rango, no solo el inicio: un ítem largo ("09:00 17:00")
                // no se leía, y en mes y agenda no hay alto de card que lo comunique.
                // Los de todo el día no llevan hora: la banda ya dice cuándo son.
                const timeLabel = reminder.is_all_day
                    ? ''
                    : `${format(start, 'HH:mm')}–${format(end, 'HH:mm')}`;
                // El glifo va en el label y no en un badge propio para no tocar los cuatro
                // consumidores de `reminder-visuals`, que dibujan la card en cada vista.
                const repeatGlyph = reminder.series_id ? '↻' : '';

                return {
                    id: `reminder-${reminder.id}`,
                    title: reminder.title,
                    label: [timeLabel, repeatGlyph, reminder.title].filter(Boolean).join(' '),
                    start,
                    end,
                    allDay: reminder.is_all_day,
                    doctorGroupId: CALENDAR_ITEMS_DOCTOR_GROUP_ID,
                    calendarGroupId: reminder.calendar_id || UNASSIGNED_CALENDAR_GROUP_ID,
                    data: { ...reminder, kind: 'reminder' as const },
                    color: reminder.color || '#8b5cf6',
                };
            })
            .filter((event): event is NonNullable<typeof event> => event !== null);

        return [...events, ...reminderEvents];
    }, [appointments, calendars, reminders, selectedCalendarIds, selectedDoctorIds, eventLabelFormat, colorByStatus, statusDisplayMatrix, statusDisplayByCalendar, isBulkMode, user?.id, t, canUpdateAppointments]);

    const visibleCalendarItems = React.useMemo(
        () => reminders.filter((reminder) => {
            if (reminder.status === 'cancelled') return false;
            if (!canManageReminder(reminder, user?.id)) return false;
            if (reminder.calendar_id && !selectedCalendarIds.includes(String(reminder.calendar_id))) return false;
            if (!fetchRange) return true;
            const start = parseISO(reminder.start_datetime.replace(/Z$/, ''));
            return isValid(start) && start >= fetchRange.start && start <= fetchRange.end;
        }),
        [fetchRange, reminders, selectedCalendarIds, user?.id],
    );
    const hasVisibleCalendarItems = visibleCalendarItems.length > 0;
    const hasVisibleUnassignedItems = visibleCalendarItems.some((reminder) => !reminder.calendar_id);

    // ── "Huecos"/blocking: clinic schedules. `/schedules` requires `sede_id`, so
    // fetch the availability of every sede and combine.
    // `loadClinicSchedules` se reusa desde el refresco en vivo: si otro usuario
    // edita los horarios semanales (Configuración → Horarios), la grilla tiene
    // que repintar las bandas sin esperar a un reload de la página.
    const clinicSchedulesRequestRef = React.useRef(0);
    const loadClinicSchedules = React.useCallback(async () => {
        if (sedes.length === 0) return;
        const requestId = ++clinicSchedulesRequestRef.current;
        const all = await Promise.all(
            sedes.map((sede) =>
                api.get(API_ROUTES.CLINIC_SCHEDULES, { sede_id: String(sede.id) })
                    .then((data) => {
                        const rows = Array.isArray(data) ? data : ((data as { schedules?: unknown[]; data?: unknown[]; result?: unknown[] })?.schedules || (data as { data?: unknown[] })?.data || (data as { result?: unknown[] })?.result || []);
                        return (rows as ClinicSchedule[]).map((s) => ({
                            id: String((s as { id: unknown }).id),
                            day_of_week: (s as ClinicSchedule).day_of_week,
                            start_time: (s as ClinicSchedule).start_time,
                            end_time: (s as ClinicSchedule).end_time,
                            sede_id: (s as ClinicSchedule).sede_id ? String((s as ClinicSchedule).sede_id) : String(sede.id),
                        }));
                    })
                    .catch(() => [] as ClinicSchedule[]),
            ),
        );
        // Only the latest load may write: changing sede twice quickly, or an SSE
        // refresh racing the initial load, can't leave another sede's hours.
        if (requestId === clinicSchedulesRequestRef.current) setClinicSchedules(all.flat());
    }, [sedes]);
    React.useEffect(() => {
        void loadClinicSchedules();
    }, [loadClinicSchedules]);

    // Clinic exceptions (holidays / one-off openings) for out-of-office blocking.
    // A failed reload keeps the previous list: clearing it would lift every closure.
    const clinicExceptionsRequestRef = React.useRef(0);
    const loadClinicExceptions = React.useCallback(() => {
        const requestId = ++clinicExceptionsRequestRef.current;
        return api.get(API_ROUTES.EXCEPTIONS)
            // Recurrence and its day lists come along: without them calendar-gaps.ts
            // couldn't match weekly/biweekly/monthly or multi-date exceptions.
            .then((data) => {
                if (requestId === clinicExceptionsRequestRef.current) setClinicExceptions(parseClinicExceptions(data));
            })
            .catch(() => undefined);
    }, []);
    React.useEffect(() => {
        void loadClinicExceptions();
    }, [loadClinicExceptions]);

    // Cambios de disponibilidad hechos por OTRO usuario (o desde otra pestaña):
    // n8n publica `availability_changed` en `feriados/*` y `clinicschedules/*`.
    // Las bandas grises/rojas y los "huecos" se calculan de estos dos estados,
    // así que recargarlos alcanza para que el cambio se vea al instante, sin
    // recargar la página ni volver a pedir las citas (no cambiaron).
    React.useEffect(() => {
        const handler = () => {
            void loadClinicExceptions();
            void loadClinicSchedules();
        };
        window.addEventListener(AVAILABILITY_CHANGED_EVENT, handler);
        return () => window.removeEventListener(AVAILABILITY_CHANGED_EVENT, handler);
    }, [loadClinicExceptions, loadClinicSchedules]);

    // Schedules scoped to the selected sede (matching sede + rows with no sede).
    const effectiveSchedules = React.useMemo(() => {
        if (!defaultSede) return clinicSchedules;
        const scoped = clinicSchedules.filter((s) => !s.sede_id || String(s.sede_id) === String(defaultSede));
        // Don't over-filter: if the sede filter removes everything, fall back to all
        // schedules so the calendar isn't accidentally blocked end-to-end.
        return scoped.length > 0 ? scoped : clinicSchedules;
    }, [clinicSchedules, defaultSede]);

    // Sede used for clinic-wide (non per-calendar) blocking. Without a default sede
    // the timeline mixes branches, so it stays empty — unless every calendar belongs
    // to the same branch, in which case scoping to it is unambiguous.
    const timelineSede = React.useMemo(() => {
        if (defaultSede) return String(defaultSede);
        const ids = new Set(calendars.filter((c) => c.sede_id).map((c) => String(c.sede_id)));
        return ids.size === 1 ? [...ids][0] : '';
    }, [defaultSede, calendars]);

    // Exceptions scoped by sede (clinic-wide rows always included), precomputed for
    // every sede in play because the blocking memo asks for the same lists day x
    // column times. Key '' = no sede context, i.e. only the clinic-wide rows.
    // Unlike `effectiveSchedules` there is deliberately NO "don't over-filter to empty"
    // fallback: for schedules an empty list means "we lost the hours" (dangerous), for
    // exceptions it just means "nothing is closed" (correct).
    const exceptionsBySede = React.useMemo(() => {
        const map = new Map<string, ClinicException[]>();
        map.set('', filterExceptionsForSede(clinicExceptions, undefined));
        for (const cal of calendars) {
            const key = cal.sede_id ? String(cal.sede_id) : '';
            if (!map.has(key)) map.set(key, filterExceptionsForSede(clinicExceptions, key));
        }
        // The default sede may have no calendar of its own.
        if (timelineSede && !map.has(timelineSede)) {
            map.set(timelineSede, filterExceptionsForSede(clinicExceptions, timelineSede));
        }
        return map;
    }, [clinicExceptions, calendars, timelineSede]);

    const exceptionsForSede = React.useCallback((sedeId?: string): ClinicException[] => {
        const key = sedeId ? String(sedeId) : '';
        return exceptionsBySede.get(key) ?? filterExceptionsForSede(clinicExceptions, key || undefined);
    }, [exceptionsBySede, clinicExceptions]);

    // Horarios de una sede concreta; las filas sin sede son de toda la clínica.
    // Sin sede se cae a `effectiveSchedules` (la sede por defecto, con su resguardo
    // de "no filtres hasta vaciar"), que es lo que corresponde a las columnas que no
    // tienen sucursal propia: las de doctor y la línea de tiempo sin agrupar.
    const schedulesForSede = React.useCallback((sedeId?: string): ClinicSchedule[] => {
        if (!sedeId) return effectiveSchedules;
        return clinicSchedules.filter((s) => !s.sede_id || String(s.sede_id) === String(sedeId));
    }, [clinicSchedules, effectiveSchedules]);

    // ── "Habilitar horario" desde una banda bloqueada ─────────────────────────
    // Escribe en Horarios de excepción: crear aperturas o tramos de cierre,
    // recortar y borrar cierres. El diálogo pide el permiso de cada escritura.
    const enableSlotPermissions = React.useMemo(() => ({
        create: hasPermission(BUSINESS_CONFIG_PERMISSIONS.HOLIDAYS_CREATE),
        update: hasPermission(BUSINESS_CONFIG_PERMISSIONS.HOLIDAYS_UPDATE),
        delete: hasPermission(BUSINESS_CONFIG_PERMISSIONS.HOLIDAYS_DELETE),
    }), [hasPermission]);
    const canEnableSlots = enableSlotPermissions.create || enableSlotPermissions.update || enableSlotPermissions.delete;
    const [enableSlotTarget, setEnableSlotTarget] = React.useState<EnableSlotTarget | null>(null);

    // Sede, horarios y excepciones detrás de una columna de la grilla: el mismo
    // alcance con el que `blockedRanges` pinta esa columna. Una columna de
    // consultorio usa su sede; el resto (doctor, sin agrupar, sin sede) la sede
    // de la línea de tiempo ('' = toda la clínica).
    const blockingScopeForSlot = React.useCallback((slot: CalendarSlotContextMenuContext) => {
        const effGroupBy = calendarMode === 'custom' ? 'calendar' : groupBy;
        const calendarId = effGroupBy === 'calendar' && slot.context?.groupBy === 'calendar' ? slot.context.value : undefined;
        const cal = calendarId ? calendars.find((c) => String(c.id) === calendarId) : undefined;
        if (cal?.sede_id) {
            const sedeId = String(cal.sede_id);
            return { sedeId, schedules: schedulesForSede(sedeId), exceptions: exceptionsForSede(sedeId) };
        }
        return { sedeId: timelineSede, schedules: effectiveSchedules, exceptions: exceptionsForSede(timelineSede) };
    }, [calendarMode, groupBy, calendars, schedulesForSede, exceptionsForSede, timelineSede, effectiveSchedules]);

    // Bandas grises (fuera de horario) y rojas (cierres): el diálogo decide qué
    // escribir y avisa de los cierres que no se pueden tocar desde acá.
    const enableSlotTargetFor = React.useCallback((slot: CalendarSlotContextMenuContext): EnableSlotTarget | null => {
        if (!slot.isBlocked || !blockUnavailable || effectiveSchedules.length === 0) return null;
        const { sedeId, schedules, exceptions } = blockingScopeForSlot(slot);
        const slotMin = slot.date.getHours() * 60 + slot.date.getMinutes();
        const suggested = suggestEnableWindow(slot.date, schedules, exceptions, slotMin);
        if (!suggested) return null;
        return {
            day: slot.date,
            sedeId: sedeId || undefined,
            sedeName: sedeId ? sedes.find((s) => String(s.id) === sedeId)?.name : undefined,
            singleBranch: sedes.length <= 1,
            schedules,
            exceptions,
            initialStartMin: suggested.startMin,
            initialEndMin: suggested.endMin,
        };
    }, [blockUnavailable, effectiveSchedules, blockingScopeForSlot, sedes]);

    // ── "Bloquear horario" desde un horario abierto ───────────────────────────
    // Crea un cierre de una vez. Que además recorte aperturas pide su propio
    // permiso, y eso lo controla el diálogo escritura por escritura.
    const [blockSlotTarget, setBlockSlotTarget] = React.useState<BlockSlotTarget | null>(null);

    const blockSlotTargetFor = React.useCallback((slot: CalendarSlotContextMenuContext): BlockSlotTarget | null => {
        if (slot.isBlocked || !blockUnavailable || effectiveSchedules.length === 0) return null;
        // Un cierre es de la sede, no del doctor: desde su columna se leería como
        // "bloquear a este doctor" y cerraría a todos.
        if (slot.context?.groupBy === 'doctor') return null;
        const { sedeId, schedules, exceptions } = blockingScopeForSlot(slot);
        const slotMin = slot.date.getHours() * 60 + slot.date.getMinutes();
        const suggested = suggestBlockWindow(slot.date, schedules, exceptions, slotMin);
        if (!suggested) return null;
        return {
            day: slot.date,
            sedeId: sedeId || undefined,
            sedeName: sedeId ? sedes.find((s) => String(s.id) === sedeId)?.name : undefined,
            singleBranch: sedes.length <= 1,
            schedules,
            exceptions: clinicExceptions,
            calendarIds: calendars
                .filter((c) => !sedeId || String(c.sede_id ?? '') === sedeId)
                .map((c) => String(c.id)),
            initialStartMin: suggested.startMin,
            initialEndMin: suggested.endMin,
        };
    }, [blockUnavailable, effectiveSchedules, blockingScopeForSlot, sedes, clinicExceptions, calendars]);

    // Todas las agendas que alcanza el cierre: `appointments` solo tiene las visibles.
    // Sin agendas no se consulta, porque sin filtro el backend devolvería todas las citas.
    const loadDayAppointmentsForBlock = React.useCallback(async (target: BlockSlotTarget) => {
        if (target.calendarIds.length === 0) return [];
        return getAppointments(target.calendarIds, startOfDay(target.day), endOfDay(target.day), calendars, services, doctors, t, colorSourcesFor);
    }, [calendars, services, doctors, t, colorSourcesFor]);

    const renderSlotContextMenu = React.useCallback((slot: CalendarSlotContextMenuContext) => {
        const enableTarget = canEnableSlots ? enableSlotTargetFor(slot) : null;
        const blockTarget = enableSlotPermissions.create ? blockSlotTargetFor(slot) : null;
        return (
            <>
                {enableTarget && (
                    <>
                        <ContextMenuItem
                            className="flex cursor-pointer items-center gap-2"
                            // Next tick: the menu has to finish unwinding its pointer-events
                            // lock before the dialog takes its own.
                            data-help-id="appointments.btn.slot-enable"
                            onSelect={() => setTimeout(() => setEnableSlotTarget(enableTarget), 0)}
                        >
                            <CalendarClock className="h-4 w-4" />
                            {tEnableSlot('menuItem')}
                        </ContextMenuItem>
                        <ContextMenuSeparator />
                    </>
                )}
                <ContextMenuItem
                    disabled={slot.isBlocked}
                    className="flex cursor-pointer items-center gap-2"
                    data-help-id="appointments.btn.slot-new-appointment"
                    onSelect={() => handleCreateAppointmentFromSlot(slot)}
                >
                    <CalendarPlus className="h-4 w-4" />
                    {tReminders('createType.appointment')}
                </ContextMenuItem>
                <ContextMenuItem
                    className="flex cursor-pointer items-center gap-2"
                    data-help-id="appointments.btn.slot-new-reminder"
                    onSelect={() => handleCreateReminderFromSlot(slot)}
                >
                    <BellRing className="h-4 w-4" />
                    {tReminders('createType.reminder')}
                </ContextMenuItem>
                <ContextMenuItem
                    className="flex cursor-pointer items-center gap-2"
                    data-help-id="appointments.btn.slot-new-note"
                    onSelect={() => handleCreateNoteFromSlot(slot)}
                >
                    <FileText className="h-4 w-4" />
                    {tReminders('createType.note')}
                </ContextMenuItem>
                {blockTarget && (
                    <>
                        <ContextMenuSeparator />
                        <ContextMenuItem
                            className="flex cursor-pointer items-center gap-2"
                            data-help-id="appointments.btn.slot-block"
                            // Next tick, like "Habilitar": the menu releases its pointer-events lock first.
                            onSelect={() => setTimeout(() => setBlockSlotTarget(blockTarget), 0)}
                        >
                            <Ban className="h-4 w-4" />
                            {tBlockSlot('menuItem')}
                        </ContextMenuItem>
                    </>
                )}
            </>
        );
    }, [canEnableSlots, enableSlotPermissions.create, enableSlotTargetFor, blockSlotTargetFor, handleCreateAppointmentFromSlot, handleCreateNoteFromSlot, handleCreateReminderFromSlot, tReminders, tEnableSlot, tBlockSlot]);

    // Visible days for the blocking overlay (independent of the Huecos toggle).
    const blockVisibleDays = React.useMemo(() => {
        if (!blockUnavailable || !fetchRange?.start || !fetchRange?.end) return [];
        try {
            return eachDayOfInterval({ start: fetchRange.start, end: fetchRange.end });
        } catch {
            return [];
        }
    }, [blockUnavailable, fetchRange]);

    // Safeguard: blocking requires configured schedules (they define the working
    // hours). Exceptions only refine them. Without schedules we can't know the
    // hours, so nothing is blocked (avoids locking the whole calendar).
    const blockingConfigured = effectiveSchedules.length > 0;

    const blockedRanges = React.useMemo<BlockedRange[]>(() => {
        if (!blockUnavailable || !blockingConfigured) return [];
        const isGroupingView = ['day', '2-day', '3-day', '4-day', '5-day', '6-day', 'week'].includes(currentView);
        // Custom mode always renders grouped-by-calendar columns (regardless of the
        // grouped_by setting), so the ranges must be tagged per calendar to match.
        const effGroupBy = calendarMode === 'custom' ? 'calendar' : groupBy;
        // Exceptions for columns with no branch of their own (doctor columns, the
        // ungrouped timeline, the "sin agenda" column).
        const clinicWideExceptions = exceptionsForSede(timelineSede);
        const tagDay = (day: Date, sched: ClinicSchedule[], exc: ClinicException[], groupValue?: string): BlockedRange[] =>
            computeBlockedRanges(day, sched, exc)
                .map((r) => ({ dayKey: format(day, 'yyyy-MM-dd'), startMin: r.startMin, endMin: r.endMin, groupValue, reason: r.reason, note: r.note }));

        // Grouped by consultorio: each column blocks per its calendar's SEDE schedules
        // and that sede's exceptions (plus the clinic-wide ones).
        if (isGroupingView && effGroupBy === 'calendar') {
            const calendarRanges = calendars.flatMap((cal) => {
                const sedeId = cal.sede_id ? String(cal.sede_id) : '';
                const sched = schedulesForSede(sedeId);
                const exc = sedeId ? exceptionsForSede(sedeId) : clinicWideExceptions;
                return blockVisibleDays.flatMap((day) => tagDay(day, sched, exc, String(cal.id)));
            });
            if (!hasVisibleUnassignedItems || calendarMode === 'custom') return calendarRanges;
            return [
                ...calendarRanges,
                ...blockVisibleDays.flatMap((day) => tagDay(day, effectiveSchedules, clinicWideExceptions, UNASSIGNED_CALENDAR_GROUP_ID)),
            ];
        }
        // Grouped by doctor: clinic-wide hours, tagged per column so each shows them.
        // A doctor column has no branch, so only branch-agnostic exceptions apply.
        if (isGroupingView && effGroupBy === 'doctor') {
            const doctorRanges = doctors.flatMap((doc) =>
                blockVisibleDays.flatMap((day) => tagDay(day, effectiveSchedules, clinicWideExceptions, String(doc.id))),
            );
            if (!hasVisibleCalendarItems) return doctorRanges;
            return [
                ...doctorRanges,
                ...blockVisibleDays.flatMap((day) => tagDay(day, effectiveSchedules, clinicWideExceptions, CALENDAR_ITEMS_DOCTOR_GROUP_ID)),
            ];
        }
        // Non-grouped: a single clinic-wide timeline.
        return blockVisibleDays.flatMap((day) => tagDay(day, effectiveSchedules, clinicWideExceptions, undefined));
    }, [blockUnavailable, blockingConfigured, currentView, groupBy, calendarMode, blockVisibleDays, effectiveSchedules, schedulesForSede, exceptionsForSede, timelineSede, calendars, doctors, hasVisibleCalendarItems, hasVisibleUnassignedItems]);

    const blockedFullDays = React.useMemo<Set<string>>(() => {
        if (!blockUnavailable || !blockingConfigured) return new Set();
        // Month cells are clinic-wide: use the timeline's exception scope.
        const exc = exceptionsForSede(timelineSede);
        const set = new Set<string>();
        for (const day of blockVisibleDays) {
            if (getAvailableIntervals(day, effectiveSchedules, exc).length === 0) {
                set.add(format(day, 'yyyy-MM-dd'));
            }
        }
        return set;
    }, [blockUnavailable, blockingConfigured, blockVisibleDays, effectiveSchedules, exceptionsForSede, timelineSede]);

    const gapVisibleDays = React.useMemo(() => {
        if (!gapsActive || !fetchRange?.start || !fetchRange?.end) return [];
        try {
            return eachDayOfInterval({ start: fetchRange.start, end: fetchRange.end });
        } catch {
            return [];
        }
    }, [gapsActive, fetchRange]);

    const handleToggleGaps = React.useCallback(() => {
        setGapsActive((prev) => {
            const next = !prev;
            if (next) {
                setIsBulkMode(false); // gaps y bulk son mutuamente excluyentes
                setSearchActive(false); // idem con Buscar cita
                resetSearchState();
            }
            if (!next) setSelectedGap(null);
            return next;
        });
    }, [resetSearchState]);

    const handleCloseGaps = React.useCallback(() => {
        setGapsActive(false);
        setSelectedGap(null);
    }, []);

    const handleSelectGap = React.useCallback((gap: Gap) => {
        const context = (gap.groupValue && groupBy !== 'none')
            ? { groupBy: groupBy as 'doctor' | 'calendar' | 'sede', value: gap.groupValue }
            : undefined;

        // Floating card open: the chosen gap becomes the draft's new slot.
        if (hasAnchoredInlineDraft) {
            if (!isSavingInline) moveInlineDraftTo(gap.start, context);
            setGapsActive(false);
            setSelectedGap(null);
            return;
        }

        // Custom mode always uses the centered inline window. Outside custom mode,
        // the saved preference applies only to time-grid views.
        const isTimeGrid = ['day', '2-day', '3-day', '4-day', '5-day', '6-day', 'week'].includes(currentView);
        if (isCustomMode || (calendarSettings?.inline_appointment_creation && isTimeGrid)) {
            // Fuera de la columna de un doctor: el único doctor activo, si hay uno solo.
            const draftDoctor = (context?.groupBy === 'doctor' ? (doctors.find((d) => String(d.id) === String(context.value)) ?? null) : null) ?? getSoleDoctor(doctors);
            const customCalendarId = isCustomMode ? (personalizedCalendarId ?? selectedCalendarIds[0] ?? null) : null;
            const draftCalendarId = context?.groupBy === 'calendar' ? context.value : customCalendarId;
            const draftCalendar = (draftCalendarId ? (calendars.find((c) => String(c.id) === String(draftCalendarId)) ?? null) : null) ?? findDoctorCalendar(draftDoctor, calendars);
            const draftContext = context ?? (draftCalendarId ? { groupBy: 'calendar' as const, value: String(draftCalendarId) } : undefined);
            setInlineDraft(createInlineDraftState({ date: gap.start, context: draftContext, durationMin: newAppointmentMinutes, patient: null, services: [], doctor: draftDoctor, calendar: draftCalendar, notes: '', summary: '' }));
            setGapsActive(false);
            setSelectedGap(null);
            return;
        }

        setEditingAppointment(null);
        setIsReschedulingMode(false);
        const base: {
            date: string;
            time: string;
            doctor?: UserType | null;
            calendar?: CalendarType | null;
        } = {
            date: format(gap.start, 'yyyy-MM-dd'),
            time: format(gap.start, 'HH:mm'),
        };
        // Prefill the doctor/consultorio when the gap belongs to a grouped column.
        if (gap.groupValue) {
            if (groupBy === 'doctor') {
                const doctor = doctors.find((d) => String(d.id) === String(gap.groupValue));
                if (doctor) base.doctor = doctor;
            } else if (groupBy === 'calendar') {
                const calendar = calendars.find((c) => String(c.id) === String(gap.groupValue));
                if (calendar) base.calendar = calendar;
            }
        }
        setSlotInitialData(base);
        setCreateOpen(true);
        // Per the requirement: selecting a proposal closes the panel and clears the effect.
        setGapsActive(false);
        setSelectedGap(null);
    }, [groupBy, doctors, calendars, calendarSettings?.inline_appointment_creation, currentView, newAppointmentMinutes, isCustomMode, personalizedCalendarId, selectedCalendarIds, hasAnchoredInlineDraft, isSavingInline, moveInlineDraftTo]);

    const handleSelectDoctor = React.useCallback((doctorId: string, checked: boolean) => {
        setSelectedDoctorIds(prev => {
            if (checked) {
                return [...prev, doctorId];
            } else {
                return prev.filter(id => id !== doctorId);
            }
        });
    }, []);

    const showGroupControls = ['day', '2-day', '3-day', '4-day', '5-day', '6-day', 'week'].includes(currentView);
    // The doctors filter also applies to the agenda (schedule) view, even though
    // that view does not support column grouping.
    const showDoctorFilter = showGroupControls || currentView === 'schedule';

    const handleSelectCalendar = React.useCallback((calendarId: string, checked: boolean) => {
        setSelectedCalendarIds(prev => {
            if (checked) {
                return [...prev, calendarId];
            } else {
                return prev.filter(id => id !== calendarId);
            }
        });
    }, []);

    const doctorGroupingColumns = React.useMemo<CalendarGroupingColumn[]>(() => {
        const columns: CalendarGroupingColumn[] = doctors
            .filter((doctor) => selectedDoctorIds.includes(doctor.id))
            .map((doctor) => ({
                id: doctor.id,
                label: doctor.name,
                value: doctor.id,
                color: (doctor as any).color ?? undefined,
            }));
        if (hasVisibleCalendarItems) {
            columns.push({
                id: CALENDAR_ITEMS_DOCTOR_GROUP_ID,
                label: tReminders('groupedItems'),
                value: CALENDAR_ITEMS_DOCTOR_GROUP_ID,
            });
        }
        return columns;
    }, [doctors, selectedDoctorIds, hasVisibleCalendarItems, tReminders]);

    const calendarGroupingColumns = React.useMemo<CalendarGroupingColumn[]>(() => {
        const columns: CalendarGroupingColumn[] = calendars
            .filter((calendar) => selectedCalendarIds.includes(calendar.id))
            .map((calendar) => ({
                id: calendar.id,
                label: calendar.name,
                value: calendar.id,
                color: (calendar as any).color ?? undefined,
            }));
        if (hasVisibleUnassignedItems) {
            columns.push({
                id: UNASSIGNED_CALENDAR_GROUP_ID,
                label: tReminders('noCalendar'),
                value: UNASSIGNED_CALENDAR_GROUP_ID,
            });
        }
        return columns;
    }, [calendars, selectedCalendarIds, hasVisibleUnassignedItems, tReminders]);

    // Calendars grouped by sede, used by the calendar selector to offer a
    // per-sede "select all" toggle. Calendars without a sede fall into a
    // dedicated bucket rendered separately.
    const calendarSedeGroups = React.useMemo(() => {
        const groups = new Map<string, { id: string; name: string; calendars: CalendarType[] }>();
        const noSede: CalendarType[] = [];
        calendars.forEach((cal) => {
            if (cal.sede_id) {
                if (!groups.has(cal.sede_id)) {
                    const sedeName = sedes.find(s => s.id === cal.sede_id)?.name || cal.sede_name || cal.sede_id;
                    groups.set(cal.sede_id, { id: cal.sede_id, name: sedeName, calendars: [] });
                }
                groups.get(cal.sede_id)!.calendars.push(cal);
            } else {
                noSede.push(cal);
            }
        });
        return { sedeGroups: Array.from(groups.values()), noSede };
    }, [calendars, sedes]);

    // Sede de una cita (por su calendario), para el botón de copiar día, hora y sede.
    const sedeNameOf = React.useCallback(
        (appointment: Appointment | null | undefined) => resolveAppointmentSedeName(appointment, calendars, sedes),
        [calendars, sedes],
    );

    // Subtitle for the "Mostrar/Ocultar Calendarios" button: "all", "all of a sede",
    // or "X of Y".
    const calendarsSubtitle = React.useMemo(() => {
        const total = calendars.length;
        if (total === 0) return '';
        const selected = selectedCalendarIds.filter((id) => calendars.some((c) => c.id === id));
        const count = selected.length;
        if (count === total) return t('showingAllCalendars');
        const selectedSet = new Set(selected);
        for (const group of calendarSedeGroups.sedeGroups) {
            const gids = group.calendars.map((c) => c.id);
            if (gids.length === count && gids.every((id) => selectedSet.has(id))) {
                return t('showingAllOfSede', { sede: group.name });
            }
        }
        return t('showingCountCalendars', { count, total });
    }, [calendars, selectedCalendarIds, calendarSedeGroups, t]);

    // Subtitle for the "Mostrar/Ocultar Doctores" button: "all" or "X of Y".
    const doctorsSubtitle = React.useMemo(() => {
        const total = doctors.length;
        if (total === 0) return '';
        const count = selectedDoctorIds.filter((id) => doctors.some((d) => d.id === id)).length;
        if (count === total) return t('showingAllDoctors');
        return t('showingCountDoctors', { count, total });
    }, [doctors, selectedDoctorIds, t]);

    const handleSelectSede = React.useCallback((calendarIds: string[], checked: boolean) => {
        setSelectedCalendarIds(prev => {
            if (checked) {
                return Array.from(new Set([...prev, ...calendarIds]));
            }
            return prev.filter(id => !calendarIds.includes(id));
        });
    }, []);

    const groupingColumns = React.useMemo<CalendarGroupingColumn[]>(() => {
        if (groupBy === 'doctor') return doctorGroupingColumns;
        if (groupBy === 'calendar') return calendarGroupingColumns;
        return [];
    }, [calendarGroupingColumns, doctorGroupingColumns, groupBy]);

    // ── Custom mode: show a single agenda at a time ──────────────────────────
    // Keep the shown agenda valid: default to the first visible one, and fall
    // back to it if the current selection gets hidden.
    React.useEffect(() => {
        if (!isCustomMode) return;
        setPersonalizedCalendarId((prev) => {
            if (prev && selectedCalendarIds.includes(prev)) return prev;
            // Sin `prev` todavía estamos en el arranque (o recién se entró al modo):
            // es el único momento en que se recupera la agenda recordada. Después no,
            // porque llegar acá con `prev` puesto significa que esa agenda se ocultó y
            // corresponde caer a la primera visible, no volver a la de la sesión previa.
            if (!prev && restoredPersonalizedId && selectedCalendarIds.includes(restoredPersonalizedId)) {
                return restoredPersonalizedId;
            }
            return firstVisibleCalendarId;
        });
    }, [isCustomMode, selectedCalendarIds, firstVisibleCalendarId, restoredPersonalizedId]);

    // Se guarda la agenda efectiva y no solo el clic en el panel: saltar a una cita
    // desde el buscador también cambia cuál se está mirando, y refrescar tiene que
    // devolver a esa.
    React.useEffect(() => {
        if (!isCustomMode || !personalizedCalendarId) return;
        try {
            window.localStorage.setItem(PERSONALIZED_CALENDAR_KEY, personalizedCalendarId);
        } catch { /* localStorage bloqueado: se pierde la preferencia, nada más */ }
    }, [isCustomMode, personalizedCalendarId]);
    // On entering custom mode, open the Agendas panel first so the user picks an
    // agenda before seeing its appointments; closing it on leaving the mode.
    React.useEffect(() => {
        setAgendasPanelOpen(isCustomMode);
    }, [isCustomMode]);

    // In custom mode force calendar grouping with a single column, and filter
    // events to that one agenda (so month/agenda views also show only it).
    const effectiveGroupBy: CalendarGroupBy = isCustomMode ? 'calendar' : groupBy;
    const effectiveGroupingColumns = React.useMemo<CalendarGroupingColumn[]>(() => {
        if (!isCustomMode) return groupingColumns;
        const cal = calendars.find((c) => c.id === personalizedCalendarId);
        return cal ? [{ id: cal.id, label: cal.name, value: cal.id, color: (cal as any).color ?? undefined }] : [];
    }, [isCustomMode, groupingColumns, calendars, personalizedCalendarId]);
    const effectiveEvents = React.useMemo<CalendarEvent[]>(() => {
        if (!isCustomMode || !personalizedCalendarId) return calendarEvents;
        // Reminders carry no calendarGroupId, so they're excluded in custom mode.
        return calendarEvents.filter((e) => (e as { calendarGroupId?: string }).calendarGroupId === personalizedCalendarId);
    }, [isCustomMode, personalizedCalendarId, calendarEvents]);

    /**
     * Los de todo el día salen del array de la rejilla y van a la banda fija de arriba.
     *
     * No es una preferencia estética: con `start` 00:00 y `end` 23:59, `getEventsWithLayout`
     * los encadenaría en un cluster con TODAS las citas del día y, como ordena "a igual
     * inicio, primero la más larga", quedarían en `stackLevel 0` empujando la columna
     * entera hacia la derecha. Rompen el día completo, no solo su propia card.
     */
    const gridEvents = React.useMemo<CalendarEvent[]>(
        () => effectiveEvents.filter((event) => !event.allDay),
        [effectiveEvents],
    );

    // Live preview of the inline draft on the grid (floating-card mode only). It lands
    // in the column of the draft's agenda/doctor, so picking another one in the card
    // moves it; when the draft has none, it stays in the clicked column.
    const inlineDraftPreview = React.useMemo<CalendarDraftPreview | null>(() => {
        if (!hasAnchoredInlineDraft || !inlineDraft) return null;
        const contextValue = inlineDraft.context?.groupBy === effectiveGroupBy ? inlineDraft.context.value : undefined;
        const groupValue = effectiveGroupBy === 'calendar'
            ? (inlineDraft.calendar?.id ? String(inlineDraft.calendar.id) : contextValue)
            : effectiveGroupBy === 'doctor'
                ? (inlineDraft.doctor?.id ? String(inlineDraft.doctor.id) : contextValue)
                : undefined;
        const subtitle = [inlineDraft.services.map((s) => s.name).join(', '), inlineDraft.doctor?.name]
            .filter(Boolean)
            .join(' · ');
        return {
            start: inlineDraft.date,
            end: addMinutes(inlineDraft.date, inlineDraft.durationMin || 30),
            groupValue,
            title: inlineDraft.patient?.name || inlineDraft.summary.trim() || (inlineDraft.editing ? tInline('editTitle') : tInline('title')),
            subtitle: subtitle || undefined,
            color: inlineDraftAccentColor(inlineDraft),
            conflict: inlineDraftOverlaps(inlineDraft, appointments) || inlineAvailability === 'unavailable',
            sourceEventId: inlineDraft.editing?.id ? String(inlineDraft.editing.id) : undefined,
        };
    }, [hasAnchoredInlineDraft, inlineDraft, effectiveGroupBy, appointments, inlineAvailability, tInline]);

    const allDayEvents = React.useMemo<CalendarEvent[]>(
        () => effectiveEvents.filter((event) => event.allDay),
        [effectiveEvents],
    );

    // ── Franja horaria visible (preferencia del usuario) ─────────────────────
    // Solo recorta lo que se ve en las vistas con horas: no toca citas ni horarios.
    const visibleHoursMode = calendarSettings?.visible_hours_mode ?? DEFAULT_VISIBLE_HOURS_MODE;
    const isTimeGridView = ['day', '2-day', '3-day', '4-day', '5-day', '6-day', 'week'].includes(currentView);
    // Días de la rejilla: el rango cargado sin los días ocultos (si se ocultan todos,
    // la vista los muestra igual).
    const visibleHoursDays = React.useMemo(() => {
        if (!isTimeGridView || !fetchRange?.start || !fetchRange?.end) return [];
        let days: Date[];
        try {
            days = eachDayOfInterval({ start: fetchRange.start, end: fetchRange.end });
        } catch {
            return [];
        }
        const hidden = calendarSettings?.hidden_weekdays ?? [];
        const shown = days.filter((day) => !hidden.includes(day.getDay()));
        return shown.length > 0 ? shown : days;
    }, [isTimeGridView, fetchRange, calendarSettings?.hidden_weekdays]);

    const preferredVisibleHours = React.useMemo<VisibleHoursRange | null>(() => {
        if (!isTimeGridView) return null;
        if (visibleHoursMode === 'custom') {
            return customVisibleHoursRange(calendarSettings?.visible_hours_start, calendarSettings?.visible_hours_end);
        }
        if (visibleHoursMode !== 'clinic' || clinicSchedules.length === 0) return null;
        // Agrupado por consultorio: la jornada de la sede de cada columna en pantalla.
        // Si no, la de la línea de tiempo (sede por defecto), igual que el bloqueo.
        const scopes: ClinicHoursScope[] = effectiveGroupBy === 'calendar' && effectiveGroupingColumns.length > 0
            ? effectiveGroupingColumns.map((col) => {
                const cal = calendars.find((c) => String(c.id) === String(col.value));
                const sedeId = cal?.sede_id ? String(cal.sede_id) : '';
                return { schedules: schedulesForSede(sedeId), exceptions: exceptionsForSede(sedeId || timelineSede) };
            })
            : [{ schedules: effectiveSchedules, exceptions: exceptionsForSede(timelineSede) }];
        return clinicVisibleHoursRange(visibleHoursDays, scopes);
    }, [isTimeGridView, visibleHoursMode, calendarSettings?.visible_hours_start, calendarSettings?.visible_hours_end, clinicSchedules.length, effectiveGroupBy, effectiveGroupingColumns, calendars, schedulesForSede, exceptionsForSede, timelineSede, effectiveSchedules, visibleHoursDays]);

    // "Ver todas las horas" desde el aviso: es temporal (no se guarda) y se apaga al
    // cambiar la preferencia, para que el cambio se vea en el acto.
    const [showAllHours, setShowAllHours] = React.useState(false);
    React.useEffect(() => {
        setShowAllHours(false);
    }, [visibleHoursMode, calendarSettings?.visible_hours_start, calendarSettings?.visible_hours_end]);
    const visibleHours = showAllHours ? null : preferredVisibleHours;

    const visibleHoursDayKeys = React.useMemo(
        () => new Set(visibleHoursDays.map((day) => format(day, 'yyyy-MM-dd'))),
        [visibleHoursDays],
    );
    const hiddenByVisibleHoursCount = React.useMemo(
        () => (preferredVisibleHours ? countEventsOutsideVisibleHours(gridEvents, preferredVisibleHours, visibleHoursDayKeys) : 0),
        [preferredVisibleHours, gridEvents, visibleHoursDayKeys],
    );

    // Una cita elegida en "Buscar cita" que cae fuera de la franja se mostraría
    // recortada: se abre la vista completa. Se resuelve una vez por elección, cuando
    // la cita ya está cargada (puede llegar después, al navegar a otra semana).
    const revealedFocusNonceRef = React.useRef<number | null>(null);
    React.useEffect(() => {
        if (!focusedEvent || !preferredVisibleHours || revealedFocusNonceRef.current === focusedEvent.nonce) return;
        const event = gridEvents.find((e) => String(e.id) === String(focusedEvent.id));
        if (!event) return;
        revealedFocusNonceRef.current = focusedEvent.nonce;
        const start = typeof event.start === 'string' ? parseISO(event.start) : event.start;
        const end = typeof event.end === 'string' ? parseISO(event.end) : event.end;
        if (isValid(start) && isValid(end) && isOutsideVisibleHours(start, end, preferredVisibleHours)) setShowAllHours(true);
    }, [focusedEvent, gridEvents, preferredVisibleHours]);

    /**
     * Lo que realmente ocupa la agenda a efectos de "Buscar huecos".
     *
     * Quedan afuera las notas y los recordatorios —son apuntes del equipo, no
     * tiempo reservado con un paciente— y las citas canceladas, que liberan su
     * horario. La grilla los sigue dibujando igual: esto solo decide contra qué se
     * calcula el tiempo libre.
     */
    const gapBusyEvents = React.useMemo<CalendarEvent[]>(
        () => calendarEvents.filter((ev) => {
            const data = ev.data as { kind?: string; status?: unknown } | undefined;
            if (!data || data.kind === 'reminder') return false;
            return normalizeAppointmentStatus(data.status) !== 'cancelled';
        }),
        [calendarEvents],
    );

    const calendarGaps = React.useMemo<Gap[]>(() => {
        if (!gapsActive) return [];
        // Los huecos SIEMPRE se recortan contra el horario de la sede y sus
        // excepciones, esté encendida o no la preferencia de "bloquear no
        // disponible": esa preferencia decide si se pintan las bandas grises, no si
        // se puede ofrecer un horario en el que la sede no atiende. Sin horarios
        // cargados no hay contra qué contrastar y se cae a la ventana por defecto.
        const useIntervals = blockingConfigured;
        const clinicWideExceptions = exceptionsForSede(timelineSede);
        const dayGapsFor = (
            evts: CalendarEvent[],
            day: Date,
            exc: ClinicException[] = clinicWideExceptions,
            sched: ClinicSchedule[] = effectiveSchedules,
        ): Gap[] =>
            useIntervals
                ? computeDayGapsForIntervals(evts, day, DEFAULT_MIN_GAP_MINUTES, getAvailableIntervals(day, sched, exc))
                : computeDayGaps(evts, day, DEFAULT_MIN_GAP_MINUTES, getBusinessWindow(day, clinicSchedules));
        // Grouped (by doctor/consultorio): free slots PER column, so a consultorio's
        // continuous free time merges across hours regardless of other columns.
        // Only the grid views render grouped columns; month/schedule/year use union.
        const isGroupingView = ['day', '2-day', '3-day', '4-day', '5-day', '6-day', 'week'].includes(currentView);
        // Use the effective grouping so custom mode (always grouped by calendar)
        // gets gaps tagged with the shown agenda's column value.
        if (isGroupingView && effectiveGroupBy !== 'none' && effectiveGroupingColumns.length > 0) {
            return effectiveGroupingColumns.flatMap((col) => {
                // Cada columna de consultorio conoce su sucursal, así que se le aplican
                // SUS horarios y SUS feriados: los de otra sede no pueden ni tallarle
                // huecos falsos ni ofrecerle un día que en su sede está cerrado.
                const cal = effectiveGroupBy === 'calendar' ? calendars.find((c) => String(c.id) === String(col.value)) : undefined;
                const sedeId = cal?.sede_id ? String(cal.sede_id) : '';
                const exc = sedeId ? exceptionsForSede(sedeId) : clinicWideExceptions;
                const sched = schedulesForSede(sedeId);
                return gapVisibleDays.flatMap((day) =>
                    dayGapsFor(filterEventsByDayAndGroup(gapBusyEvents, day, effectiveGroupBy, col.value), day, exc, sched)
                        .map((g) => ({ ...g, groupValue: col.value, groupLabel: col.label })),
                );
            });
        }
        // Non-grouped: a single timeline (union of all visible events).
        if (useIntervals) {
            return gapVisibleDays.flatMap((day) => dayGapsFor(gapBusyEvents, day));
        }
        return computeRangeGaps(gapBusyEvents, gapVisibleDays, clinicSchedules);
    }, [gapsActive, blockingConfigured, effectiveGroupBy, effectiveGroupingColumns, currentView, gapBusyEvents, gapVisibleDays, clinicSchedules, effectiveSchedules, schedulesForSede, exceptionsForSede, timelineSede, calendars]);

    // ── Comandos de voz (src/lib/voice/commands/calendar*.ts) ─────────────────
    // La voz ve lo mismo que la pantalla y pide las cosas con las funciones de la
    // pantalla: nunca cambia este estado por su cuenta.
    const voiceVisibleAppointments = React.useMemo(() => {
        const doctorIds = new Set(selectedDoctorIds.map(String));
        const calendarIds = new Set((isCustomMode && activeCalendarId ? [activeCalendarId] : selectedCalendarIds).map(String));
        return appointments.filter((appt) => {
            const doctorId = String(appt.doctorId || '');
            const calendarId = String(appt.calendar_source_id || appt.calendar_id || '');
            return (!doctorId || doctorIds.has(doctorId)) && (!calendarId || calendarIds.has(calendarId));
        });
    }, [appointments, selectedDoctorIds, selectedCalendarIds, isCustomMode, activeCalendarId]);

    const openVoiceAppointmentForm = React.useCallback((request: CalendarVoiceFormRequest): 'dialog' | 'inline' => {
        const startKey = { date: format(request.start, 'yyyy-MM-dd'), time: format(request.start, 'HH:mm') };
        if (request.mode === 'edit' && request.appointment) {
            // Igual que "Editar" del menú: la tarjeta en el calendario o el formulario.
            if (openInlineDraftForAppointment(request.appointment, false)) return 'inline';
            setInlineDraft(null);
            setVoiceRescheduleTo(null);
            setEditingAppointment(request.appointment);
            setIsReschedulingMode(false);
            setCreateOpen(true);
            return 'dialog';
        }
        if (request.mode === 'reschedule' && request.appointment) {
            // Igual que "Reprogramar" del menú: en modo personalizado, la tarjeta en el calendario.
            if (calendarMode === 'custom' && openInlineDraftForAppointment(request.appointment, true)) {
                moveInlineDraftTo(request.start);
                return 'inline';
            }
            setInlineDraft(null);
            setEditingAppointment(request.appointment);
            setIsReschedulingMode(true);
            setVoiceRescheduleTo(startKey);
            setCreateOpen(true);
            return 'dialog';
        }
        // Sin doctor dicho: el único doctor activo, si hay uno solo.
        const doctor = request.doctor ?? getSoleDoctor(doctors);
        const calendar = request.calendar ?? null;
        const servicesForDraft = request.services ?? [];
        const isTimeGrid = ['day', '2-day', '3-day', '4-day', '5-day', '6-day', 'week'].includes(currentView);
        setEditingAppointment(null);
        if (isCustomMode || (calendarSettings?.inline_appointment_creation && isTimeGrid)) {
            const calendarId = calendar?.id ?? (isCustomMode ? activeCalendarId : null);
            const context = groupBy === 'doctor' && doctor && !isCustomMode
                ? { groupBy: 'doctor' as const, value: String(doctor.id) }
                : calendarId ? { groupBy: 'calendar' as const, value: String(calendarId) } : undefined;
            const doctorServices = doctor?.id ? doctorServiceMap.get(String(doctor.id)) : undefined;
            const total = servicesForDraft.length ? sumServicesDuration(servicesForDraft, doctorServices, services) : 0;
            setInlineDraft(createInlineDraftState({
                date: request.start,
                context,
                durationMin: total > 0 ? total : newAppointmentMinutes,
                patient: request.patient ?? null,
                services: servicesForDraft,
                doctor,
                calendar: calendar ?? (calendarId ? (calendars.find((c) => String(c.id) === String(calendarId)) ?? null) : null),
                notes: '',
                summary: '',
            }));
            return 'inline';
        }
        setInlineDraft(null);
        setIsReschedulingMode(false);
        setScheduleNextData(null);
        setSlotInitialData({ ...startKey, doctor, calendar, user: request.patient ?? null, services: servicesForDraft });
        setCreateOpen(true);
        return 'dialog';
    }, [
        calendarMode, openInlineDraftForAppointment, moveInlineDraftTo, currentView, isCustomMode,
        calendarSettings?.inline_appointment_creation, activeCalendarId, groupBy, doctorServiceMap, services,
        newAppointmentMinutes, calendars, setInlineDraft, setEditingAppointment, setIsReschedulingMode, setCreateOpen,
    ]);

    // Voz en "Bloquear / Habilitar horario" y en el formulario de recordatorio: pedidos
    // numerados que los diálogos aplican una vez, y lo que ellos avisan.
    const [slotVoiceControl, setSlotVoiceControl] = React.useState<SlotDialogVoiceControl | null>(null);
    const [slotVoiceStatus, setSlotVoiceStatus] = React.useState<SlotDialogVoiceStatus | null>(null);
    const [reminderVoiceControl, setReminderVoiceControl] = React.useState<FormVoiceControl | null>(null);
    const [reminderVoiceStatus, setReminderVoiceStatus] = React.useState<{ saving: boolean; error: string | null } | null>(null);
    const [reminderVoiceTitle, setReminderVoiceTitle] = React.useState<string | null>(null);

    const voiceSearchAppointments = React.useCallback(async (query: string) => {
        const rows = await searchAppointments({ q: query, limit: 50 });
        return rows
            .map((row) => mapApiAppointmentRow(row, calendars, services, doctors, t, colorSourcesFor))
            .filter((a): a is Appointment => a !== null);
    }, [calendars, services, doctors, t, colorSourcesFor]);

    const voiceActions: CalendarVoiceActions = {
        goToDate: (date) => setSearchFocusDate(new Date(date.getTime())),
        setView: (view) => { setCurrentView(view); setInlineDraft(null); },
        setSelectedDoctorIds,
        setSelectedCalendarIds,
        setActiveCalendar: (id) => {
            setSelectedCalendarIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
            setPersonalizedCalendarId(id);
        },
        setGroupBy,
        openSearch: (query) => {
            setIsBulkMode(false);
            setGapsActive(false);
            setSelectedGap(null);
            setSearchCollapsed(false);
            setSearchActive(true);
            setSearchQuery(query);
        },
        closeSearch: handleCloseSearch,
        setGapsActive: (on) => {
            if (!on) { handleCloseGaps(); return; }
            setIsBulkMode(false);
            setSearchActive(false);
            resetSearchState();
            setGapsActive(true);
        },
        focusAppointment,
        searchAppointments: voiceSearchAppointments,
        changeStatus: (appointment, status, extra) => updateStatus({ appointment, newStatus: status, ...extra }),
        openAppointmentForm: openVoiceAppointmentForm,
        patchAppointmentForm: (patch: CalendarVoiceFormPatch) => {
            if (inlineDraft) {
                setInlineDraft((d) => {
                    if (!d) return d;
                    const doctor = patch.doctor !== undefined ? patch.doctor : d.doctor;
                    let next: InlineAppointmentDraftState = {
                        ...d,
                        doctor,
                        ...(patch.start ? { date: patch.start } : {}),
                        ...(patch.calendar !== undefined ? { calendar: patch.calendar } : {}),
                        ...(patch.patient ? { patient: patch.patient } : {}),
                        ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
                    };
                    if (patch.services) {
                        const doctorServices = doctor?.id ? doctorServiceMap.get(String(doctor.id)) : undefined;
                        const total = sumServicesDuration(patch.services, doctorServices, services);
                        next = { ...next, services: patch.services, ...(total > 0 ? { durationMin: total } : {}) };
                    }
                    if (patch.endTime) {
                        const [h, m] = patch.endTime.split(':').map(Number);
                        const end = new Date(next.date);
                        end.setHours(h, m, 0, 0);
                        const minutes = Math.round((end.getTime() - next.date.getTime()) / 60000);
                        if (minutes >= 5) next = { ...next, durationMin: minutes };
                    }
                    return next;
                });
                return;
            }
            if (!isCreateOpen) return;
            setVoiceFormPatch((prev) => ({
                seq: (prev?.seq ?? 0) + 1,
                doctor: patch.doctor,
                services: patch.services,
                date: patch.start ? format(patch.start, 'yyyy-MM-dd') : undefined,
                time: patch.start ? format(patch.start, 'HH:mm') : undefined,
                endTime: patch.endTime,
                calendar: patch.calendar,
                user: patch.patient ?? undefined,
                notes: patch.notes,
            }));
        },
        readAppointmentForm: () => {
            if (inlineDraft) {
                const end = new Date(inlineDraft.date.getTime() + inlineDraft.durationMin * 60000);
                return {
                    notes: inlineDraft.notes ?? '',
                    services: inlineDraft.services,
                    doctor: inlineDraft.doctor,
                    calendar: inlineDraft.calendar,
                    patient: inlineDraft.patient,
                    start: inlineDraft.date,
                    endTime: format(end, 'HH:mm'),
                };
            }
            const snap = isCreateOpen ? voiceFormSnapshotRef.current : null;
            if (!snap) return null;
            const start = snap.date && snap.time ? parseISO(`${snap.date}T${snap.time}`) : null;
            return {
                notes: snap.notes ?? '',
                services: snap.services,
                doctor: snap.doctor,
                calendar: snap.calendar,
                patient: snap.user,
                start: start && isValid(start) ? start : null,
                endTime: snap.endTime || null,
            };
        },
        closeAppointmentForm: () => {
            if (inlineDraft) { closeInlineDraft(); return; }
            if (isCreateOpen) handleOpenChange(false);
        },
        submitAppointmentForm: () => {
            if (inlineDraft) void saveInlineDraft.run();
            else if (isCreateOpen) setVoiceSubmitSignal((n) => n + 1);
        },
        changeColor: async (appointment, colorId) => (await colorChangeAction.run(colorEventKey(appointment), appointment, colorId)) === true,
        reassign: async (appointment, change) => !!(await reassignAction.run(appointment.id, appointment, change)),
        retime: async (appointment, start, end) => {
            const originalStart = appointment.start?.dateTime ? parseISO(appointment.start.dateTime.replace(/Z$/, '')) : null;
            const originalEnd = appointment.end?.dateTime ? parseISO(appointment.end.dateTime.replace(/Z$/, '')) : null;
            if (!originalStart || !originalEnd) return false;
            const result = await eventTimeAction.run(String(appointment.id), {
                data: { ...appointment, kind: 'appointment' as const },
                eventId: String(appointment.id),
                mode: start.getTime() === originalStart.getTime() ? 'resize-end' : 'move',
                start,
                end,
                originalStart,
                originalEnd,
                blocked: false,
            });
            return result === true;
        },
        deleteAppointment: async (appointment) => (await softDelete.run(appointment)) === true,
        openAppointmentTool: (appointment, target) => {
            if (target === 'session') { void handleOpenClinicSession(appointment); return 'ok'; }
            if (!appointment.patientId) return 'noPatient';
            const { patientId, patientName } = appointment;
            switch (target) {
                case 'history': openPatientHistory(patientId, patientName); break;
                case 'documents': openPatientDocuments(patientId, patientName); break;
                case 'appointments': openPatientAppointments(patientId, patientName); break;
                case 'accounts':
                    if (!canViewPatientStatement) return 'denied';
                    openAccountStatement(patientId, patientName);
                    break;
                case 'patient': {
                    const contact = getEffectiveAppointmentContact(appointment);
                    openPatientView({ userId: patientId, userName: patientName, userEmail: contact.email, userPhone: contact.phone, initialTab: 'info' });
                    break;
                }
                case 'bill': handleQuickBillFromContext(appointment); break;
            }
            return 'ok';
        },
        openSlotDialog: ({ kind, day, sedeId, startMin, endMin }) => {
            if (!blockUnavailable || effectiveSchedules.length === 0) return 'unavailable';
            const sid = sedeId ?? timelineSede;
            const schedules = sedeId && sedeId !== timelineSede ? schedulesForSede(sedeId) : effectiveSchedules;
            const base = {
                day,
                sedeId: sid || undefined,
                sedeName: sid ? sedes.find((s) => String(s.id) === sid)?.name : undefined,
                singleBranch: sedes.length <= 1,
                schedules,
                initialStartMin: startMin,
                initialEndMin: endMin,
            };
            setSlotVoiceControl(null);
            setSlotVoiceStatus(null);
            if (kind === 'enable') {
                setBlockSlotTarget(null);
                setEnableSlotTarget({ ...base, exceptions: exceptionsForSede(sid) });
            } else {
                setEnableSlotTarget(null);
                setBlockSlotTarget({
                    ...base,
                    exceptions: clinicExceptions,
                    calendarIds: calendars.filter((c) => !sid || String(c.sede_id ?? '') === sid).map((c) => String(c.id)),
                });
            }
            return 'opened';
        },
        controlSlotDialog: (control) => setSlotVoiceControl((prev) => ({ ...control, seq: (prev?.seq ?? 0) + 1 })),
        closeSlotDialog: () => {
            setBlockSlotTarget(null);
            setEnableSlotTarget(null);
        },
        openReminderForm: ({ type, start, title }) => {
            setEditingReminder(null);
            setReminderInitialDate(start);
            setReminderInitialType(type);
            setReminderInitialCalendarId(isCustomMode ? (personalizedCalendarId ?? selectedCalendarIds[0] ?? null) : null);
            setReminderVoiceTitle(title);
            setReminderVoiceControl(null);
            setIsReminderFormOpen(true);
        },
        submitReminderForm: () => setReminderVoiceControl((prev) => ({ seq: (prev?.seq ?? 0) + 1, submit: true })),
        closeReminderForm: () => {
            setIsReminderFormOpen(false);
            setEditingReminder(null);
            setReminderInitialDate(null);
            setReminderVoiceTitle(null);
        },
        markReminderDone: async (reminder) => (await markReminderDoneAction.run(reminder.id, reminder)) === true,
        deleteReminder: async (reminder, scope) => (await reminderDeleteAction.run(reminder.id, reminder, scope)) === true,
        print: () => setIsPrintScheduleOpen(true),
        refresh: forceRefresh,
        today: () => setSearchFocusDate(new Date()),
        setZoom: applyCalendarZoom,
        exitBulk: () => { if (isBulkMode) handleToggleBulkMode(); },
        setAgendasPanel: ({ open, pinned }) => {
            if (pinned !== undefined && pinned !== agendasPanelPinned) handleToggleAgendasPinned();
            if (open !== undefined) setAgendasPanelOpen(open);
            else if (pinned) setAgendasPanelOpen(true);
        },
        updateSettings: async (patch) => {
            const previous = calendarSettings ?? DEFAULT_CALENDAR_SETTINGS;
            const next = { ...previous, ...patch };
            handleSettingsEditorChange(next);
            try {
                const saved = await saveCalendarSettings(next, patch, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
                handleSettingsEditorChange(saved);
                return true;
            } catch (error) {
                console.error('[voice] calendar settings save failed', error);
                handleSettingsEditorChange(previous);
                return false;
            }
        },
        setSettingsOpen: setIsSettingsPopoverOpen,
        controlExport: (control) => {
            if (!isPrintScheduleOpen) setIsPrintScheduleOpen(true);
            // Al abrir, el diálogo arranca en hoy: el pedido se aplica en el render siguiente.
            const delay = isPrintScheduleOpen ? 0 : 60;
            window.setTimeout(() => setExportVoiceControl((prev) => ({ ...control, seq: (prev?.seq ?? 0) + 1 })), delay);
        },
        closeExport: () => setIsPrintScheduleOpen(false),
        searchPatients: (query) => searchPatientsForVoice(query),
        openPatient: (patient) => openPatientView({ userId: patient.id, userName: patient.name, userEmail: patient.email || undefined, userPhone: patient.phone || undefined }),
        askPatientAi: async (appointment, question) => {
            const result = await queryDoctorAi({
                appointment_id: String(appointment.id),
                patient_id: appointment.patientId ? String(appointment.patientId) : undefined,
                doctor_id: appointment.doctorId ? String(appointment.doctorId) : undefined,
                query: question,
                channel: 'voice',
            });
            const answer = (result?.answer ?? result?.output ?? '').trim();
            if (!answer) return null;
            return { answer, speech: (result?.speak_text ?? answer).trim() };
        },
        getPatientFacts: (patient, needs) => loadPatientFacts(patient, needs),
        openPatientAction: (patient, action, appointment) => {
            const user = { id: patient.id, name: patient.name, email: '', phone_number: '', is_active: true, avatar: '' } as UserType;
            switch (action) {
                case 'quote':
                    if (appointment) { handleCreateQuoteForAppointment(appointment); return 'ok'; }
                    setQuoteLinkTarget(null);
                    setQuickQuotePatient(user);
                    setQuickQuoteInitialItems(undefined);
                    setIsQuickQuoteOpen(true);
                    return 'ok';
                case 'invoice':
                    if (appointment) { handleCreateInvoiceForAppointment(appointment); return 'ok'; }
                    setInvoiceLinkTarget(null);
                    setInvoicePatient(user);
                    setInvoiceInitialItems(undefined);
                    setIsInvoiceFormOpen(true);
                    return 'ok';
                case 'treatment':
                    setVoiceTreatmentPatient(user);
                    return 'ok';
                case 'session':
                    if (!appointment) return 'needsAppointment';
                    void handleOpenClinicSession(appointment);
                    return 'ok';
                case 'bill':
                    if (appointment) { handleQuickBillFromContext(appointment); return 'ok'; }
                    openBillingWizard({ patientId: patient.id, patientName: patient.name, isSales: true }, () => refreshCalendarDataRef.current());
                    return 'ok';
            }
            return 'ok';
        },
    };

    // Se publica en cada render (sin deps): la voz siempre ve el último estado.
    // La voz (botón del riel derecho) trabaja con el contexto de la agenda mientras esta pantalla esté abierta.
    useVoiceScreen(CALENDAR_VOICE_DOMAINS);
    const voiceOwnerRef = React.useRef({});
    React.useLayoutEffect(() => {
        publishCalendarVoice({
            actions: voiceActions,
            state: {
                ready: !isDataLoading,
                view: currentView,
                customMode: isCustomMode,
                range: fetchRange,
                loadedRange,
                loading: isRefreshing,
                appointments,
                visibleAppointments: voiceVisibleAppointments,
                doctors,
                calendars,
                sedes,
                services,
                selectedDoctorIds,
                selectedCalendarIds,
                activeCalendarId,
                groupBy,
                gapsActive,
                gaps: calendarGaps,
                searchActive,
                form: { kind: inlineDraft ? 'inline' : isCreateOpen ? 'dialog' : null, saving: isSavingInline || isDialogSaving },
                reminders,
                timelineSedeId: timelineSede,
                slotDialog: blockSlotTarget
                    ? { kind: 'block', status: slotVoiceStatus }
                    : enableSlotTarget ? { kind: 'enable', status: slotVoiceStatus } : null,
                reminderForm: isReminderFormOpen ? (reminderVoiceStatus ?? { saving: false, error: null }) : null,
                zoom: calendarZoom,
                agendasPanel: { open: agendasPanelOpen, pinned: agendasPanelPinned },
                settings: calendarSettings,
                settingsOpen: isSettingsPopoverOpen,
                exportDialog: isPrintScheduleOpen ? exportVoiceStatus : null,
                canViewAccounts: canViewPatientStatement,
                bulkMode: isBulkMode,
            },
        }, voiceOwnerRef.current);
        // La cita en foco de la voz se mantiene con los datos recargados.
        refreshAppointmentFocus((id) => appointments.find((a) => String(a.id) === id));
        // Lo seleccionado en la pantalla (la tarjeta o el detalle de una cita) es de lo que se habla.
        syncUiSelection(quickView?.appointment ?? (isDetailViewOpen ? selectedAppointment : null));
    });
    React.useEffect(() => {
        const owner = voiceOwnerRef.current;
        return () => clearCalendarVoice(owner);
    }, []);

    // Render additional context menu items for the calendar event:
    // status submenu + clinic session shortcut.
    const renderEventContextMenu = (eventData: (Appointment & { kind?: 'appointment' }) | (CalendarReminder & { kind?: 'reminder' })) => {
        // Google-color swatch grid. Rendered inline at the top of the menu in the
        // default layout; in custom mode it moves into a "Cambiar color" submenu.
        // "Sin fondo" solo para citas (como en la tarjeta inline): les saca el color
        // propio y vuelven a heredar. Los recordatorios siempre llevan un color.
        // Cada muestra es un ContextMenuItem para que elegir un color cierre el menú
        // (también desde el submenú) y se pueda navegar con teclado.
        const colorSwatchClass = 'h-6 w-6 cursor-pointer justify-center rounded-full p-0 focus:ring-2 focus:ring-ring focus:ring-offset-1';
        const colorSwatchGrid = (
            <div className="grid grid-cols-4 gap-2 p-2">
                {eventData.kind !== 'reminder' && (
                    <ContextMenuItem
                        aria-label={t('inlineCreate.noBackground')}
                        title={t('inlineCreate.noBackground')}
                        disabled={isColorChangePending(eventData)}
                        className={cn(colorSwatchClass, 'border border-border bg-background text-muted-foreground hover:bg-muted')}
                        onSelect={() => handleEventColorChange(eventData, '')}
                    >
                        <Ban className="h-3.5 w-3.5" />
                    </ContextMenuItem>
                )}
                {GOOGLE_CALENDAR_COLORS.map((color) => (
                    <ContextMenuItem
                        key={color.id}
                        aria-label={color.id}
                        disabled={isColorChangePending(eventData)}
                        className={cn(colorSwatchClass, 'hover:opacity-80')}
                        style={{ backgroundColor: color.hex }}
                        onSelect={() => handleEventColorChange(eventData, color.id)}
                    />
                ))}
            </div>
        );

        if (eventData.kind === 'reminder') {
            const reminder = eventData as CalendarReminder;
            // Sin guarda de propiedad: el filtro de `reminderEvents` ya garantiza que
            // solo llegan acá ítems que el usuario puede gestionar. La guarda anterior
            // devolvía null y dejaba un ContextMenuContent vacío — el "no aparece menú".
            return (
                <>
                    {colorSwatchGrid}
                    <ContextMenuSeparator />
                    {reminder.status !== 'done' && (
                        <ContextMenuItem
                            disabled={isReminderActionPending(reminder)}
                            onClick={(e) => {
                                e.stopPropagation();
                                handleMarkReminderDone(reminder);
                            }}
                            className="flex items-center gap-2 cursor-pointer"
                        >
                            <Check className="h-4 w-4" />
                            {tReminders('markDone')}
                        </ContextMenuItem>
                    )}
                    <ContextMenuItem
                        onClick={(e) => {
                            e.stopPropagation();
                            handleEditReminder(reminder);
                        }}
                        className="flex items-center gap-2 cursor-pointer"
                    >
                        <Edit className="h-4 w-4" />
                        {tReminders('edit')}
                    </ContextMenuItem>
                    <ContextMenuItem
                        disabled={isReminderActionPending(reminder)}
                        onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteReminder(reminder);
                        }}
                        className="flex items-center gap-2 cursor-pointer text-destructive"
                    >
                        <Trash2 className="h-4 w-4" />
                        {tReminders('delete')}
                    </ContextMenuItem>
                </>
            );
        }

        const appointment = eventData as Appointment;
        // Note: per-appointment session/quote/invoice data is loaded lazily when the
        // menu actually opens (onEventContextMenuOpen), not on every render.
        const patientQuotes = appointment.patientId ? (patientQuotesMap[appointment.patientId] ?? []) : [];
        const patientInvoices = appointment.patientId ? (patientInvoicesMap[appointment.patientId] ?? []) : [];
        const linkedQuote = appointment.quote_id ? patientQuotes.find((q) => String(q.id) === String(appointment.quote_id)) : undefined;
        const linkedInvoice = appointment.invoice_id ? patientInvoices.find((i) => String(i.id) === String(appointment.invoice_id)) : undefined;
        const fmtMoney = (amount: number, currency?: string) => new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || getClinicCurrency() }).format(amount);
        const hasSession = sessionExistsMap[appointment.id];
        // Acciones de ESTA cita en vuelo: los ítems del menú que las disparan se
        // deshabilitan para que no compitan dos upserts sobre la misma fila.
        const rowActionPending =
            isReassignPending(appointment) ||
            isLinkQuotePending(appointment) ||
            isLinkInvoicePending(appointment) ||
            isColorChangePending(eventData);

        // Shared building blocks reused across the "invoke" and "custom" layouts.
        const statusSubmenu = (
            <ContextMenuSub>
                <ContextMenuSubTrigger data-help-id="appointments.btn.change-status" className="cursor-pointer gap-2">
                    <ClipboardCheck className="h-4 w-4 shrink-0" />
                    <span className="flex min-w-0 flex-col">
                        <span>{tStatusMenu('changeStatus')}</span>
                        <span className="truncate text-xs italic text-muted-foreground">{tStatus(appointment.status)}</span>
                    </span>
                </ContextMenuSubTrigger>
                <ContextMenuSubContent>
                    <AppointmentStatusContextItems
                        appointment={appointment}
                        onChange={(s, extra) => handleStatusChange(appointment, s, extra)}
                        onRequestCustomCancellation={() => handleRequestCustomCancellation(appointment)}
                        isUpdating={isUpdatingAppointmentStatus}
                        ItemComponent={ContextMenuItem}
                        SubComponent={ContextMenuSub}
                        SubTriggerComponent={ContextMenuSubTrigger}
                        SubContentComponent={ContextMenuSubContent}
                        SeparatorComponent={ContextMenuSeparator}
                    />
                </ContextMenuSubContent>
            </ContextMenuSub>
        );
        // Alternativa por menú a los gestos de arrastre: cubre teclado y lector de
        // pantalla, la vista de mes en móvil (donde las filas de agenda no tienen
        // rejilla sobre la cual arrastrar) y las cards demasiado bajas como para
        // tener tiradores de resize.
        const apptStart = appointment.start?.dateTime ? parseISO(appointment.start.dateTime.replace(/Z$/, '')) : null;
        const apptEnd = appointment.end?.dateTime ? parseISO(appointment.end.dateTime.replace(/Z$/, '')) : null;
        const apptDurationMin = apptStart && apptEnd ? Math.max(0, (apptEnd.getTime() - apptStart.getTime()) / 60000) : 0;
        const canRetimeAppointment = canUpdateAppointments
            && canReschedule(normalizeAppointmentStatus(appointment.status))
            && !!apptStart && !!apptEnd && isValid(apptStart) && isValid(apptEnd);

        const moveToSubmenu = canRetimeAppointment ? (
            <ContextMenuSub>
                <ContextMenuSubTrigger data-help-id="appointments.btn.move-to" className="cursor-pointer gap-2">
                    <CalendarIcon className="h-4 w-4 shrink-0" />
                    <span className="flex min-w-0 flex-col">
                        <span>{tDrag('moveTo')}</span>
                        <span className="truncate text-xs italic text-muted-foreground">{format(apptStart!, 'dd/MM/yyyy HH:mm')}</span>
                    </span>
                </ContextMenuSubTrigger>
                <ContextMenuSubContent className="p-0">
                    <DatePicker
                        mode="single"
                        selected={apptStart!}
                        onSelect={(date) => {
                            if (!date || !apptStart) return;
                            const nextStart = set(apptStart, {
                                year: date.getFullYear(),
                                month: date.getMonth(),
                                date: date.getDate(),
                            });
                            if (nextStart.getTime() === apptStart.getTime()) return;
                            retimeAppointment(appointment, nextStart, addMinutes(nextStart, apptDurationMin));
                        }}
                        initialFocus
                    />
                </ContextMenuSubContent>
            </ContextMenuSub>
        ) : null;

        const durationSubmenu = canRetimeAppointment ? (
            <ContextMenuSub>
                <ContextMenuSubTrigger data-help-id="appointments.btn.duration" className="cursor-pointer gap-2">
                    <Clock className="h-4 w-4 shrink-0" />
                    <span className="flex min-w-0 flex-col">
                        <span>{tDrag('duration')}</span>
                        <span className="truncate text-xs italic text-muted-foreground">{tDrag('minutes', { minutes: Math.round(apptDurationMin) })}</span>
                    </span>
                </ContextMenuSubTrigger>
                <ContextMenuSubContent>
                    {DURATION_PRESET_MINUTES.map((minutes) => (
                        <ContextMenuItem
                            key={minutes}
                            onSelect={() => {
                                if (!apptStart || Math.round(apptDurationMin) === minutes) return;
                                retimeAppointment(appointment, apptStart, addMinutes(apptStart, minutes));
                            }}
                            className="flex items-center gap-2 cursor-pointer"
                        >
                            <Check className={cn('h-4 w-4 shrink-0', Math.round(apptDurationMin) === minutes ? 'opacity-100' : 'opacity-0')} />
                            {tDrag('minutes', { minutes })}
                        </ContextMenuItem>
                    ))}
                </ContextMenuSubContent>
            </ContextMenuSub>
        ) : null;

        const doctorSubmenu = (
            <ContextMenuSub>
                <ContextMenuSubTrigger data-help-id="appointments.btn.change-doctor" disabled={rowActionPending} className="cursor-pointer gap-2">
                    <UserCog className="h-4 w-4 shrink-0" />
                    <span className="flex min-w-0 flex-col">
                        <span>{appointment.doctorId ? tPanel('changeDoctor') : tPanel('assignDoctor')}</span>
                        {appointment.doctorId && appointment.doctorName && (
                            <span className="truncate text-xs italic text-muted-foreground">{appointment.doctorName}</span>
                        )}
                    </span>
                </ContextMenuSubTrigger>
                <ContextMenuSubContent className="max-h-72 w-60 overflow-y-auto">
                    {doctors.length === 0 ? (
                        <ContextMenuItem disabled>{tPanel('noDoctorFound')}</ContextMenuItem>
                    ) : (
                        doctors.map((doctor) => (
                            <ContextMenuItem
                                key={doctor.id}
                                disabled={rowActionPending}
                                onSelect={() => {
                                    if (String(doctor.id) !== String(appointment.doctorId)) {
                                        handleReassign(appointment, { doctor });
                                    }
                                }}
                                className="flex items-center gap-2 cursor-pointer"
                            >
                                <Check className={cn('h-4 w-4 shrink-0', String(doctor.id) === String(appointment.doctorId) ? 'opacity-100' : 'opacity-0')} />
                                {doctor.color && (
                                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: doctor.color }} />
                                )}
                                <span className="min-w-0 flex-1 truncate">{doctor.name}</span>
                            </ContextMenuItem>
                        ))
                    )}
                </ContextMenuSubContent>
            </ContextMenuSub>
        );
        const calendarSubmenu = (
            <ContextMenuSub>
                <ContextMenuSubTrigger data-help-id="appointments.btn.change-calendar" disabled={rowActionPending} className="cursor-pointer gap-2">
                    <Building2 className="h-4 w-4 shrink-0" />
                    <span className="flex min-w-0 flex-col">
                        <span>{appointment.calendar_source_id ? tPanel('changeCalendar') : tPanel('assignCalendar')}</span>
                        {appointment.calendar_source_id && appointment.calendar_name && (
                            <span className="truncate text-xs italic text-muted-foreground">{appointment.calendar_name}</span>
                        )}
                    </span>
                </ContextMenuSubTrigger>
                <ContextMenuSubContent className="max-h-72 w-60 overflow-y-auto">
                    {calendars.length === 0 ? (
                        <ContextMenuItem disabled>{tPanel('noCalendarFound')}</ContextMenuItem>
                    ) : (
                        calendars.map((calendar) => (
                            <ContextMenuItem
                                key={calendar.id}
                                disabled={rowActionPending}
                                onSelect={() => {
                                    if (String(calendar.id) !== String(appointment.calendar_source_id)) {
                                        handleReassign(appointment, { calendar });
                                    }
                                }}
                                className="flex items-center gap-2 cursor-pointer"
                            >
                                <Check className={cn('h-4 w-4 shrink-0', String(calendar.id) === String(appointment.calendar_source_id) ? 'opacity-100' : 'opacity-0')} />
                                {calendar.color && (
                                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: calendar.color }} />
                                )}
                                <span className="min-w-0 flex-1 truncate">{calendar.name}</span>
                            </ContextMenuItem>
                        ))
                    )}
                </ContextMenuSubContent>
            </ContextMenuSub>
        );
        const rescheduleItem = canReschedule(appointment.status) ? (
            <ContextMenuItem
                data-help-id="appointments.btn.reschedule" key="reschedule"
                onClick={(e) => {
                    e.stopPropagation();
                    handleReschedule(appointment);
                }}
                className="flex items-center gap-2 cursor-pointer"
            >
                <CalendarSync className="h-4 w-4" />
                {tReschedule('action')}
            </ContextMenuItem>
        ) : null;
        const editItem = (
            <ContextMenuItem
                data-help-id="appointments.btn.edit-appointment" key="edit-appointment"
                onSelect={() => handleEditAppointment(appointment)}
                className="flex items-center gap-2 cursor-pointer"
            >
                <Edit className="h-4 w-4 shrink-0" />
                {t('contextMenu.editAppointment')}
            </ContextMenuItem>
        );

        // ── "custom" mode layout ──────────────────────────────────────────────
        // Patient submenu first, then the appointment statuses, then edit/delete,
        // then color and doctor/room reassignment actions.
        if (calendarMode === 'custom') {
            // Citas importadas de Google (u otras sin paciente asociado) no tienen a
            // quién mostrarle cuentas, historial ni datos — el submenú queda
            // deshabilitado en vez de abrir con todo vacío.
            const hasPatient = !!appointment.patientId;
            return (
                <>
                    <ContextMenuSeparator />
                    <ContextMenuSub>
                        <ContextMenuSubTrigger data-help-id="appointments.btn.patient-menu" disabled={!hasPatient} className="cursor-pointer gap-2 font-medium">
                            <UserRound className="h-4 w-4 shrink-0" />
                            <span className="min-w-0 flex-1 truncate">{hasPatient ? appointment.patientName : t('createDialog.none')}</span>
                        </ContextMenuSubTrigger>
                        <ContextMenuSubContent className="w-56">
                            {canViewPatientStatement && (
                                <ContextMenuItem
                                    data-help-id="appointments.btn.patient-accounts" key="patient-accounts"
                                    onSelect={() => openAccountStatement(appointment.patientId, appointment.patientName)}
                                    className="flex items-center gap-2 cursor-pointer"
                                >
                                    <FileText className="h-4 w-4 shrink-0" />
                                    {t('contextMenu.accounts')}
                                </ContextMenuItem>
                            )}
                            <ContextMenuItem
                                data-help-id="appointments.btn.patient-history" key="patient-history"
                                onSelect={() => openPatientHistory(appointment.patientId, appointment.patientName)}
                                className="flex items-center gap-2 cursor-pointer"
                            >
                                <BookOpenText className="h-4 w-4 shrink-0" />
                                {t('contextMenu.clinicHistory')}
                            </ContextMenuItem>
                            <ContextMenuItem
                                data-help-id="appointments.btn.patient-documents" key="patient-documents"
                                onSelect={() => openPatientDocuments(appointment.patientId, appointment.patientName)}
                                className="flex items-center gap-2 cursor-pointer"
                            >
                                <Images className="h-4 w-4 shrink-0" />
                                {t('contextMenu.imagesAndFiles')}
                            </ContextMenuItem>
                            <ContextMenuSeparator />
                            <ContextMenuItem
                                data-help-id="appointments.btn.patient-appointments" key="patient-appointments-history"
                                onSelect={() => openPatientAppointments(appointment.patientId, appointment.patientName)}
                                className="flex items-center gap-2 cursor-pointer"
                            >
                                <History className="h-4 w-4 shrink-0" />
                                {t('contextMenu.appointmentsHistory')}
                            </ContextMenuItem>
                            <ContextMenuSeparator />
                            <ContextMenuItem
                                data-help-id="appointments.btn.patient-data" key="patient-data"
                                onSelect={() => openPatientView({
                                    userId: appointment.patientId,
                                    userName: appointment.patientName,
                                    userEmail: getEffectiveAppointmentContact(appointment).email,
                                    userPhone: getEffectiveAppointmentContact(appointment).phone,
                                    initialTab: 'info',
                                })}
                                className="flex items-center gap-2 cursor-pointer"
                            >
                                <Users className="h-4 w-4 shrink-0" />
                                {t('contextMenu.patientData')}
                            </ContextMenuItem>
                        </ContextMenuSubContent>
                    </ContextMenuSub>

                    <ContextMenuSeparator />
                    <AppointmentStatusContextItems
                        appointment={appointment}
                        onChange={(s, extra) => handleStatusChange(appointment, s, extra)}
                        onRequestCustomCancellation={() => handleRequestCustomCancellation(appointment)}
                        isUpdating={isUpdatingAppointmentStatus}
                        ItemComponent={ContextMenuItem}
                        SubComponent={ContextMenuSub}
                        SubTriggerComponent={ContextMenuSubTrigger}
                        SubContentComponent={ContextMenuSubContent}
                        SeparatorComponent={ContextMenuSeparator}
                    />

                    <ContextMenuSeparator />
                    {editItem}
                    <ContextMenuItem
                        data-help-id="appointments.btn.delete-appointment" key="delete"
                        onClick={(e) => {
                            e.stopPropagation();
                            setSoftDeleteTarget(appointment);
                        }}
                        className="flex items-center gap-2 cursor-pointer text-destructive"
                    >
                        <Trash2 className="h-4 w-4 shrink-0" />
                        {t('contextMenu.deleteAppointment')}
                    </ContextMenuItem>

                    <ContextMenuSeparator />
                    <ContextMenuSub>
                        <ContextMenuSubTrigger data-help-id="appointments.btn.change-color" className="cursor-pointer gap-2">
                            <Palette className="h-4 w-4 shrink-0" />
                            {tPanel('changeColor')}
                        </ContextMenuSubTrigger>
                        <ContextMenuSubContent>
                            {colorSwatchGrid}
                        </ContextMenuSubContent>
                    </ContextMenuSub>
                    {doctorSubmenu}
                    {calendarSubmenu}
                    {moveToSubmenu}
                    {durationSubmenu}
                </>
            );
        }

        return (
            <>
            {colorSwatchGrid}
            <ContextMenuSeparator />
            {editItem}
            {statusSubmenu}
            {doctorSubmenu}
            {calendarSubmenu}
            {moveToSubmenu}
            {durationSubmenu}
            {rescheduleItem}
            <ContextMenuItem
                data-help-id="appointments.btn.clinic-session" key="clinic-session"
                onClick={(e) => {
                    e.stopPropagation();
                    handleOpenClinicSession(appointment);
                }}
                className="flex items-center gap-2 cursor-pointer"
            >
                <Stethoscope className="h-4 w-4" />
                {hasSession ? t('contextMenu.editSession') : t('contextMenu.createSession')}
            </ContextMenuItem>

                <ContextMenuSeparator />

                {/* Quote: link/change */}
                <ContextMenuSub onOpenChange={(o) => { if (o && appointment.patientId) ensurePatientQuotes(appointment.patientId); }}>
                    <ContextMenuSubTrigger disabled={rowActionPending} className="cursor-pointer gap-2">
                        <Link2 className="h-4 w-4 shrink-0" />
                        <span className="flex min-w-0 flex-col">
                            <span>{appointment.quote_id ? t('contextMenu.changeQuote') : t('contextMenu.linkQuote')}</span>
                            {appointment.quote_id && (
                                <span className="truncate text-xs italic text-muted-foreground">
                                    {(linkedQuote?.doc_no || appointment.quote_doc_no || appointment.quote_id)}
                                    {linkedQuote ? ` · ${fmtMoney(linkedQuote.total, linkedQuote.currency)}` : ''}
                                </span>
                            )}
                        </span>
                    </ContextMenuSubTrigger>
                    <ContextMenuSubContent className="p-0">
                        <ContextEntityPicker
                            items={patientQuotes.map((quote) => ({
                                id: String(quote.id),
                                title: quote.doc_no || String(quote.id),
                                subtitle: fmtMoney(quote.total, quote.currency),
                            }))}
                            selectedId={appointment.quote_id}
                            disabled={rowActionPending}
                            onSelect={(id) => { const quote = patientQuotes.find((q) => String(q.id) === id); if (quote && String(id) !== String(appointment.quote_id)) handleLinkQuote(appointment, quote); }}
                            onCreateNew={() => handleCreateQuoteForAppointment(appointment)}
                            createLabel={t('contextMenu.newQuote')}
                            searchPlaceholder={t('contextMenu.searchQuote')}
                            emptyText={t('contextMenu.noQuotes')}
                        />
                    </ContextMenuSubContent>
                </ContextMenuSub>

                {/* Invoice: bill/change */}
                <ContextMenuSub onOpenChange={(o) => { if (o && appointment.patientId) ensurePatientInvoices(appointment.patientId); }}>
                    <ContextMenuSubTrigger disabled={rowActionPending} className="cursor-pointer gap-2">
                        <Receipt className="h-4 w-4 shrink-0" />
                        <span className="flex min-w-0 flex-col">
                            <span>{appointment.invoice_id ? t('contextMenu.changeInvoice') : t('contextMenu.createInvoice')}</span>
                            {appointment.invoice_id && (
                                <span className="truncate text-xs italic text-muted-foreground">
                                    {(linkedInvoice?.doc_no || linkedInvoice?.invoice_doc_no || appointment.invoice_id)}
                                    {linkedInvoice ? ` · ${fmtMoney(linkedInvoice.total, linkedInvoice.currency)}` : ''}
                                </span>
                            )}
                        </span>
                    </ContextMenuSubTrigger>
                    <ContextMenuSubContent className="p-0">
                        <ContextEntityPicker
                            items={patientInvoices.map((invoice) => ({
                                id: String(invoice.id),
                                title: invoice.doc_no || invoice.invoice_doc_no || String(invoice.id),
                                subtitle: fmtMoney(invoice.total, invoice.currency),
                            }))}
                            selectedId={appointment.invoice_id}
                            disabled={rowActionPending}
                            onSelect={(id) => { const invoice = patientInvoices.find((i) => String(i.id) === id); if (invoice && String(id) !== String(appointment.invoice_id)) handleLinkInvoice(appointment, invoice); }}
                            onCreateNew={() => handleCreateInvoiceForAppointment(appointment)}
                            createLabel={t('contextMenu.newInvoice')}
                            searchPlaceholder={t('contextMenu.searchInvoice')}
                            emptyText={t('contextMenu.noInvoices')}
                        />
                    </ContextMenuSubContent>
                </ContextMenuSub>

                <ContextMenuItem
                    key="quick-bill"
                    onSelect={() => handleQuickBillFromContext(appointment)}
                    className="flex items-center gap-2 cursor-pointer font-medium text-emerald-600 focus:text-emerald-600 dark:text-emerald-400 dark:focus:text-emerald-400"
                >
                    <Zap className="h-4 w-4" />
                    {t('contextMenu.quickBill')}
                </ContextMenuItem>

                <ContextMenuSeparator />
                <ContextMenuItem
                    data-help-id="appointments.btn.delete-appointment" key="delete"
                    onClick={(e) => {
                        e.stopPropagation();
                        setSoftDeleteTarget(appointment);
                    }}
                    className="flex items-center gap-2 cursor-pointer text-destructive"
                >
                    <Trash2 className="h-4 w-4" />
                    {tPanel('delete')}
                </ContextMenuItem>
            </>
        );
    };

    // Unused form logic removed


    // Al cambiar el conjunto de agendas que se piden (incluye cambiar de agenda
    // en modo personalizado) se vacía la grilla para no mostrar las citas de la
    // agenda anterior mientras llega la nueva carga.
    React.useEffect(() => {
        setAppointments([]);
    }, [fetchCalendarIds]);

    // Stabilize prefillTreatments with useMemo to prevent unnecessary recalculations
    // Include all quote items as treatments: items with tooth_number get it prefilled, others get null
    const prefillTreatments = React.useMemo(() => {
        return quoteItems.map(item => {
            const toothNum = item.tooth_number != null ? Number(item.tooth_number) : null;
            return {
                numero_diente: toothNum != null && !isNaN(toothNum) && toothNum > 0 ? toothNum : null,
                descripcion: item.service_name,
            };
        });
    }, [quoteItems]);

    // Bulk selection header computed values
    const visibleSelectableIds = React.useMemo(
        () => appointments.filter(a => !['completed', 'cancelled', 'in_progress'].includes(a.status)).map(a => a.id),
        [appointments],
    );
    const bulkAllSelected = visibleSelectableIds.length > 0 && visibleSelectableIds.every(id => bulkSelectedIds.has(id));
    const bulkSomeSelected = !bulkAllSelected && visibleSelectableIds.some(id => bulkSelectedIds.has(id));

    // Desktop-only contextual header rendered when bulk mode is active
    const bulkModeHeaderContent = (isBulkMode && breakpoint === 'desktop') ? (
        <TooltipProvider delayDuration={300}>
            <div ref={bulkToolbarRef} className="flex items-center gap-2 w-full min-w-0">
                {/* Left: selection counter — always visible */}
                <div className="flex items-center gap-2 shrink-0">
                    <Checkbox
                        data-help-id="appointments.field.bulk-select-all"
                        checked={bulkSomeSelected ? 'indeterminate' : bulkAllSelected}
                        onCheckedChange={(c) => handleSelectAllVisible(!!c)}
                    />
                    <span className="text-sm font-medium whitespace-nowrap">
                        {bulkSelectedIds.size > 0
                            ? tBulk('selectedCount', { count: bulkSelectedIds.size })
                            : tBulk('selectHint')}
                    </span>
                    {bulkSelectedIds.size > 0 && (
                        <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => {
                            skipNextBulkFilterRef.current = true;
                            setBulkSelectedIds(new Set());
                            setBulkDoctorIds([]);
                            setBulkCalendarIds([]);
                        }}>
                            <X className="h-3.5 w-3.5 mr-1" />
                            {!isBulkToolbarCompact && tBulk('clearSelection')}
                        </Button>
                    )}
                </div>

                {/* Middle: filters */}
                <div className="flex items-center gap-2 flex-1 min-w-0">
                    {/* Date preset selector */}
                    <Select value={bulkDatePreset} onValueChange={(v) => setBulkDatePreset(v as AppointmentDatePreset)}>
                        <SelectTrigger data-help-id="appointments.filter.bulk-period" className={cn('h-8 text-xs shrink-0', isBulkToolbarCompact ? 'w-28' : 'w-36')}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {(['today', 'this_week', 'this_month'] as AppointmentDatePreset[]).map((preset) => (
                                <SelectItem key={preset} value={preset} className="text-xs">
                                    {tBulk(preset)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    {/* Doctor filter */}
                    <Popover>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <PopoverTrigger asChild>
                                    <Button data-help-id="appointments.filter.bulk-doctors" variant="outline" size="sm" className="h-8 gap-1.5 text-xs shrink-0">
                                        <Users className="h-3.5 w-3.5 shrink-0" />
                                        {!isBulkToolbarCompact && tBulk('doctorFilter')}
                                        {bulkDoctorIds.length > 0 && <Badge variant="secondary" className="h-4 px-1 text-[10px]">{bulkDoctorIds.length}</Badge>}
                                        {isBulkLoading && <Loader2 className="h-3 w-3 animate-spin" />}
                                    </Button>
                                </PopoverTrigger>
                            </TooltipTrigger>
                            {isBulkToolbarCompact && <TooltipContent>{tBulk('doctorFilter')}</TooltipContent>}
                        </Tooltip>
                        <PopoverContent className="w-52 p-2" align="start">
                            <div className="space-y-0.5">
                                {(() => {
                                    const activeDoctors = doctors.filter(d => d.is_active);
                                    const allSelected = activeDoctors.length > 0 && activeDoctors.every(d => bulkDoctorIds.includes(d.id));
                                    const someSelected = !allSelected && activeDoctors.some(d => bulkDoctorIds.includes(d.id));
                                    return (
                                        <>
                                            <label className="flex items-center gap-2 py-1.5 px-1 rounded hover:bg-muted/50 cursor-pointer border-b pb-2 mb-1">
                                                <Checkbox
                                                    checked={someSelected ? 'indeterminate' : allSelected}
                                                    onCheckedChange={(c) => setBulkDoctorIds(c ? activeDoctors.map(d => d.id) : [])}
                                                />
                                                <span className="text-sm font-medium">{t('selectAll')}</span>
                                            </label>
                                            {activeDoctors.map((doctor) => (
                                                <label key={doctor.id} className="flex items-center gap-2 py-1.5 px-1 rounded hover:bg-muted/50 cursor-pointer">
                                                    <Checkbox checked={bulkDoctorIds.includes(doctor.id)} onCheckedChange={(c) => handleSelectBulkDoctor(doctor.id, !!c)} />
                                                    <span className="text-sm">{doctor.name}</span>
                                                </label>
                                            ))}
                                        </>
                                    );
                                })()}
                            </div>
                        </PopoverContent>
                    </Popover>

                    {/* Calendar filter */}
                    <Popover>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <PopoverTrigger asChild>
                                    <Button data-help-id="appointments.filter.bulk-calendars" variant="outline" size="sm" className="h-8 gap-1.5 text-xs shrink-0">
                                        <CalendarIcon className="h-3.5 w-3.5 shrink-0" />
                                        {!isBulkToolbarCompact && tBulk('calendarFilter')}
                                        {bulkCalendarIds.length > 0 && <Badge variant="secondary" className="h-4 px-1 text-[10px]">{bulkCalendarIds.length}</Badge>}
                                        {isBulkLoading && <Loader2 className="h-3 w-3 animate-spin" />}
                                    </Button>
                                </PopoverTrigger>
                            </TooltipTrigger>
                            {isBulkToolbarCompact && <TooltipContent>{tBulk('calendarFilter')}</TooltipContent>}
                        </Tooltip>
                        <PopoverContent className="w-52 p-2" align="start">
                            <div className="space-y-0.5">
                                {(() => {
                                    const allSelected = calendars.length > 0 && calendars.every(c => bulkCalendarIds.includes(c.id));
                                    const someSelected = !allSelected && calendars.some(c => bulkCalendarIds.includes(c.id));
                                    return (
                                        <>
                                            <label className="flex items-center gap-2 py-1.5 px-1 rounded hover:bg-muted/50 cursor-pointer border-b pb-2 mb-1">
                                                <Checkbox
                                                    checked={someSelected ? 'indeterminate' : allSelected}
                                                    onCheckedChange={(c) => setBulkCalendarIds(c ? calendars.map(c => c.id) : [])}
                                                />
                                                <span className="text-sm font-medium">{t('selectAll')}</span>
                                            </label>
                                            {calendars.map((cal) => (
                                                <label key={cal.id} className="flex items-center gap-2 py-1.5 px-1 rounded hover:bg-muted/50 cursor-pointer">
                                                    <Checkbox checked={bulkCalendarIds.includes(cal.id)} onCheckedChange={(c) => handleSelectBulkCalendar(cal.id, !!c)} />
                                                    <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: cal.color }} />
                                                    <span className="text-sm truncate">{cal.name}</span>
                                                </label>
                                            ))}
                                        </>
                                    );
                                })()}
                            </div>
                        </PopoverContent>
                    </Popover>
                </div>

                {/* Right: action buttons — always visible */}
                <div className="flex items-center gap-2 shrink-0">
                    <Separator orientation="vertical" className="h-5" />
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                size="sm"
                                className="h-8 gap-1.5 text-xs"
                                disabled={bulkSelectedIds.size === 0}
                                data-help-id="appointments.btn.bulk-reassign" onClick={() => setIsReassignDialogOpen(true)}
                             aria-label={tBulk('reassignDoctor')}>
                                <Stethoscope className="h-3.5 w-3.5 shrink-0" />
                                {!isBulkToolbarCompact && tBulk('reassignDoctor')}
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>{tBulk('reassignDoctor')}</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button data-help-id="appointments.btn.bulk-exit" variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={handleToggleBulkMode} aria-label={tBulk('exitBulkMode')}>
                                <X className="h-3.5 w-3.5 shrink-0" />
                                {!isBulkToolbarCompact && tBulk('exitBulkMode')}
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>{tBulk('exitBulkMode')}</TooltipContent>
                    </Tooltip>
                </div>
            </div>
        </TooltipProvider>
    ) : undefined;

    return (
        <Card className="border-none shadow-none h-full">
            <CardContent className="relative p-0 h-[calc(100vh-6rem)] min-h-[600px]">
                {initialLoadError && (calendars.length === 0 || !calendarSettings) ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
                        <AlertTriangle className="h-8 w-8 text-destructive" />
                        <p className="font-medium">{tLoadErrors('title')}</p>
                        <p className="max-w-md text-sm text-muted-foreground">{tLoadErrors('description')}</p>
                        <Button variant="outline" onClick={() => { void loadInitialData(); }} loading={isDataLoading}>
                            {tLoadErrors('retry')}
                        </Button>
                    </div>
                ) : !calendarSettings ? (
                    <div className="flex h-full w-full items-center justify-center">
                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                ) : (
                    <div
                        className={cn('flex h-full', calendarHighlight?.tintVars && 'gap-2 rounded-xl p-2')}
                        style={calendarHighlight?.tintVars
                            ? { backgroundColor: calendarHighlight.color, ...(calendarHighlight.tintVars as React.CSSProperties) }
                            : undefined}
                    >
                        {isCustomMode && agendasPanelOpen && (
                            <CalendarAgendasPanel
                                sedeGroups={calendarSedeGroups.sedeGroups}
                                noSede={calendarSedeGroups.noSede}
                                visibleIds={selectedCalendarIds}
                                selectedId={personalizedCalendarId}
                                onSelect={(id) => {
                                    setPersonalizedCalendarId(id);
                                    if (!agendasPanelPinned) setAgendasPanelOpen(false);
                                }}
                                onClose={() => setAgendasPanelOpen(false)}
                                pinned={agendasPanelPinned}
                                onTogglePinned={handleToggleAgendasPinned}
                            />
                        )}
                        <div className={cn('relative h-full min-w-0 flex-1', isCustomMode && agendasPanelOpen && '[&_.calendar-container]:rounded-l-none')}>
                        {calendarHighlight && calendarHighlight.mode !== 'full' && (
                            <>
                                <div
                                    aria-hidden
                                    className={cn('pointer-events-none absolute inset-0 z-30', calendarHighlight.mode === 'strong' ? 'border-[3px]' : 'border-t-4')}
                                    style={{ borderColor: calendarHighlight.color }}
                                />
                                {calendarHighlight.mode === 'strong' && (
                                    // Abajo a la izquierda: arriba están los controles del encabezado.
                                    <div
                                        aria-hidden
                                        className="pointer-events-none absolute bottom-[3px] left-3 z-30 max-w-[60%] truncate rounded-t-md px-2 py-0.5 text-[11px] font-semibold shadow-sm"
                                        style={{ backgroundColor: calendarHighlight.color, color: calendarHighlight.textColor }}
                                    >
                                        {calendarHighlight.label}
                                    </div>
                                )}
                            </>
                        )}
                        {gapsActive && (
                            <CalendarGapsPanel
                                gaps={calendarGaps}
                                selectedGapKey={selectedGap ? gapKey(selectedGap) : undefined}
                                dateLocale={gapsDateLocale}
                                onSelect={handleSelectGap}
                                onClose={handleCloseGaps}
                            />
                        )}
                        {searchActive && !searchCollapsed && (
                            <CalendarSearchPanel
                                query={searchQuery}
                                onQueryChange={setSearchQuery}
                                results={searchResultItems}
                                isLoading={isSearching}
                                hasSearched={searchHasSearched}
                                hasError={searchError}
                                onRetry={() => setSearchRetryNonce((n) => n + 1)}
                                minChars={SEARCH_MIN_CHARS}
                                selectedId={selectedSearchId ?? undefined}
                                dateLocale={gapsDateLocale}
                                calendars={searchPanelCalendars}
                                selectedCalendarIds={searchCalendarIds}
                                onSelectedCalendarIdsChange={setSearchCalendarIds}
                                onSelect={handleSelectSearchResult}
                                onClose={handleCloseSearch}
                            />
                        )}
                        {searchActive && searchCollapsed && (
                            <CalendarSearchResultsChip
                                query={searchQuery}
                                count={searchResultItems.length}
                                onExpand={handleExpandSearch}
                                onClose={handleCloseSearch}
                            />
                        )}
                        {/* Aviso de la franja horaria: cuántas citas quedan fuera y acceso
                            temporal a la vista completa. Cede el lugar al error de carga. */}
                        {!appointmentsError && preferredVisibleHours && (showAllHours || hiddenByVisibleHoursCount > 0) && (
                            <div
                                className="absolute bottom-3 left-1/2 z-40 flex w-max max-w-[92%] -translate-x-1/2 items-center gap-2 rounded-full border bg-card/95 py-1 pl-3 pr-1 text-xs text-muted-foreground shadow-lg backdrop-blur"
                                role="status"
                                data-help-id="appointments.section.visible-hours-notice"
                            >
                                <AlarmClock className="h-3.5 w-3.5 shrink-0" />
                                <span>
                                    {showAllHours
                                        ? tCalendar('visibleHours.showingAll')
                                        : tCalendar('visibleHours.outsideCount', { count: hiddenByVisibleHoursCount })}
                                </span>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 shrink-0 rounded-full px-2.5 text-xs font-medium text-primary"
                                    data-help-id="appointments.btn.visible-hours-toggle"
                                    onClick={() => setShowAllHours((v) => !v)}
                                >
                                    {showAllHours ? tCalendar('visibleHours.backToRange') : tCalendar('visibleHours.showAll')}
                                </Button>
                            </div>
                        )}
                        {appointmentsError && (
                            <div className="absolute bottom-3 left-1/2 z-40 flex w-[min(92%,28rem)] -translate-x-1/2 items-center gap-2 rounded-lg border border-destructive/30 bg-card/95 px-3 py-2 text-xs text-destructive shadow-lg backdrop-blur">
                                <AlertTriangle className="h-4 w-4 shrink-0" />
                                <span className="flex-1">{tLoadErrors('fetchError')}</span>
                                <Button variant="outline" size="sm" className="h-7 shrink-0 px-2 text-xs" onClick={forceRefresh} loading={isRefreshing}>
                                    {tLoadErrors('retry')}
                                </Button>
                            </div>
                        )}
                        <Calendar
                            view={currentView}
                            headerActionsClusterRef={setHeaderActionsEl}
                            hourSlotHeight={hourSlotHeight}
                            slotMinutes={slotDuration}
                            hiddenWeekdays={calendarSettings?.hidden_weekdays}
                            visibleHours={visibleHours}
                            events={gridEvents}
                            allDayEvents={allDayEvents}
                            focusDate={searchFocusDate}
                            focusedEventId={focusedEvent?.id ?? null}
                            focusEventNonce={focusedEvent?.nonce ?? 0}
                            // Desktop: el panel de búsqueda (w-80 + right-3) tapa el
                            // borde derecho; se descuenta al centrar la cita elegida.
                            focusScrollRightInset={!isMobile && searchActive && !searchCollapsed ? 344 : 0}
                            onDateChange={onDateChange}
                            isLoading={isRefreshing}
                            onEventClick={handleEventClick}
                            onEventColorChange={handleEventColorChange}
                            // With the floating draft open the grid stays interactive, so the
                            // actions that would replace the draft (edit, context menus) are off
                            // until it is saved or discarded.
                            onEventDoubleClick={isBulkMode || hasAnchoredInlineDraft ? undefined : (data) => {
                                if (data?.kind === 'reminder') {
                                    handleEditReminder(data as CalendarReminder);
                                    return;
                                }
                                handleEditAppointment(data as Appointment);
                            }}
                            // Móvil: sin menú contextual en las cards. Su long-press competía con
                            // el de arrastrar; las acciones están en el sheet del toque simple.
                            onEventContextMenu={isBulkMode || isMobile || hasAnchoredInlineDraft ? undefined : renderEventContextMenu}
                            onEventContextMenuOpen={isBulkMode || isMobile || hasAnchoredInlineDraft ? undefined : (data) => { if (data?.kind !== 'reminder') requestAppointmentMenuData(data as Appointment); }}
                            inlineDraft={inlineDraft ? { date: inlineDraft.date, durationMin: inlineDraft.durationMin, groupValue: inlineDraft.context?.value } : null}
                            renderInlineDraft={renderInlineDraft}
                            inlineDraftLayout={inlineDraftLivePreview ? 'anchored' : 'overlay'}
                            draftPreview={inlineDraftPreview}
                            groupBy={effectiveGroupBy}
                            groupingColumns={effectiveGroupingColumns}
                            hideTitle={isCustomMode}
                            arrowsBeforeToday={isCustomMode}
                            hideTimeGutter={isCustomMode}
                            zoom={calendarZoom}
                            onZoomChange={applyCalendarZoom}
                            showZoomSlider={!isCustomMode}
                            leadingActions={isCustomMode ? (
                                <Button
                                    variant={agendasPanelOpen ? 'default' : 'outline'}
                                    size="sm"
                                    className="h-10 gap-1.5 shrink-0"
                                    data-help-id="appointments.btn.agendas" onClick={() => setAgendasPanelOpen((o) => !o)}
                                    title="Ctrl+B"
                                >
                                    <CalendarDays className="h-4 w-4" />
                                    {tCalendar('agendas')}
                                </Button>
                            ) : undefined}
                            onViewChange={(v) => { setCurrentView(v); setInlineDraft(null); }}
                            selectedAppointmentIds={isBulkMode ? bulkSelectedIds : undefined}
                            onToggleAppointmentSelect={isBulkMode ? handleToggleAppointmentSelect : undefined}
                            bulkModeContent={bulkModeHeaderContent}
                            onSlotClick={handleSlotClick}
                            onCreateClick={handleNewAppointmentClick}
                            renderSlotContextMenu={hasAnchoredInlineDraft ? undefined : renderSlotContextMenu}
                            gaps={gapsActive ? calendarGaps : undefined}
                            selectedGapKey={selectedGap ? gapKey(selectedGap) : undefined}
                            onGapClick={handleSelectGap}
                            blockedRanges={blockedRanges}
                            blockedFullDays={blockedFullDays}
                            // Solo en modo custom, que es donde la rejilla muestra una única
                            // agenda. Apagado en bulk (ahí se ven citas de agendas ocultas) y
                            // con la tarjeta inline abierta (su backdrop ya tapa la grilla).
                            enableEventDrag={isCustomMode && !isBulkMode && !inlineDraft}
                            canDragEvent={canDragCalendarEvent}
                            onEventDrop={applyEventTimeChange}
                            onEventResize={applyEventTimeChange}
                            filterSheet={
                                <div className="space-y-6">
                                    {/* Quick actions (compact layouts): Buscar cita / Buscar huecos / Operaciones
                                        en Lotes live here instead of the header row to keep it on a single line. */}
                                    <Button
                                        variant={searchActive ? 'default' : 'outline'}
                                        size="sm"
                                        className="h-10 w-full justify-start gap-2"
                                        data-help-id="appointments.btn.search" onClick={handleToggleSearch}
                                    >
                                        <Search className="h-4 w-4 shrink-0" />
                                        <span className="truncate">{tSearch('button')}</span>
                                    </Button>
                                    <div className="grid grid-cols-2 gap-2">
                                        <Button
                                            variant={gapsActive ? 'default' : 'outline'}
                                            size="sm"
                                            className="h-10 justify-start gap-2"
                                            data-help-id="appointments.btn.gaps" onClick={handleToggleGaps}
                                        >
                                            <CalendarSearch className="h-4 w-4 shrink-0" />
                                            <span className="truncate">{tGaps('button')}</span>
                                        </Button>
                                        <Button
                                            variant={isBulkMode ? 'default' : 'outline'}
                                            size="sm"
                                            className="h-10 justify-start gap-2"
                                            onClick={handleToggleBulkMode}
                                        >
                                            <Layers className="h-4 w-4 shrink-0" />
                                            <span className="truncate">{tBulk('toggleButton')}</span>
                                        </Button>
                                    </div>
                                    <Separator />
                                    {/* Bulk selection filters (mobile) */}
                                    {isBulkMode && (
                                        <>
                                            <div>
                                                <h4 className="text-sm font-semibold mb-3">{tBulk('panelTitle')}</h4>
                                                <Select value={bulkDatePreset} onValueChange={(v) => setBulkDatePreset(v as AppointmentDatePreset)}>
                                                    <SelectTrigger className="h-8 w-full text-xs mb-3">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {(['today', 'this_week', 'this_month'] as AppointmentDatePreset[]).map((preset) => (
                                                            <SelectItem key={preset} value={preset} className="text-xs">
                                                                {tBulk(preset)}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                                <div className="space-y-1 mb-3">
                                                    <p className="text-xs text-muted-foreground font-medium mb-1">{tBulk('doctorFilter')}</p>
                                                    {(() => {
                                                        const activeDoctors = doctors.filter(d => d.is_active);
                                                        const allSelected = activeDoctors.length > 0 && activeDoctors.every(d => bulkDoctorIds.includes(d.id));
                                                        const someSelected = !allSelected && activeDoctors.some(d => bulkDoctorIds.includes(d.id));
                                                        return (
                                                            <>
                                                                <label className="flex items-center gap-2 py-1.5 px-1 rounded hover:bg-muted/50 cursor-pointer border-b pb-2 mb-1">
                                                                    <Checkbox
                                                                        checked={someSelected ? 'indeterminate' : allSelected}
                                                                        onCheckedChange={(c) => setBulkDoctorIds(c ? activeDoctors.map(d => d.id) : [])}
                                                                    />
                                                                    <span className="text-sm font-medium">{t('selectAll')}</span>
                                                                </label>
                                                                {activeDoctors.map((doctor) => (
                                                                    <label key={doctor.id} className="flex items-center gap-2 py-1.5 px-1 rounded hover:bg-muted/50 cursor-pointer">
                                                                        <Checkbox checked={bulkDoctorIds.includes(doctor.id)} onCheckedChange={(c) => handleSelectBulkDoctor(doctor.id, !!c)} />
                                                                        <span className="text-sm">{doctor.name}</span>
                                                                    </label>
                                                                ))}
                                                            </>
                                                        );
                                                    })()}
                                                </div>
                                                <div className="space-y-1 mb-3">
                                                    <p className="text-xs text-muted-foreground font-medium mb-1">{tBulk('calendarFilter')}</p>
                                                    {(() => {
                                                        const allSelected = calendars.length > 0 && calendars.every(c => bulkCalendarIds.includes(c.id));
                                                        const someSelected = !allSelected && calendars.some(c => bulkCalendarIds.includes(c.id));
                                                        return (
                                                            <>
                                                                <label className="flex items-center gap-2 py-1.5 px-1 rounded hover:bg-muted/50 cursor-pointer border-b pb-2 mb-1">
                                                                    <Checkbox
                                                                        checked={someSelected ? 'indeterminate' : allSelected}
                                                                        onCheckedChange={(c) => setBulkCalendarIds(c ? calendars.map(cal => cal.id) : [])}
                                                                    />
                                                                    <span className="text-sm font-medium">{t('selectAll')}</span>
                                                                </label>
                                                                {calendars.map((cal) => (
                                                                    <label key={cal.id} className="flex items-center justify-between py-1.5 px-1 rounded hover:bg-muted/50 cursor-pointer">
                                                                        <div className="flex items-center gap-2">
                                                                            <Checkbox checked={bulkCalendarIds.includes(cal.id)} onCheckedChange={(c) => handleSelectBulkCalendar(cal.id, !!c)} />
                                                                            <span className="text-sm">{cal.name}</span>
                                                                        </div>
                                                                        <div className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: cal.color }} />
                                                                    </label>
                                                                ))}
                                                            </>
                                                        );
                                                    })()}
                                                </div>
                                                {isBulkLoading && (
                                                    <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground py-1">
                                                        <Loader2 className="h-4 w-4 animate-spin" />
                                                        {tBulk('applying')}
                                                    </div>
                                                )}
                                            </div>
                                            <Separator />
                                        </>
                                    )}
                                    {/* Calendars section */}
                                    {!isCustomMode && (
                                        <>
                                            <div>
                                                <h4 className="text-sm font-semibold mb-3">{t('calendars')}</h4>
                                                <div className="flex gap-2 mb-3">
                                                    <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => setSelectedCalendarIds(calendars.map(c => c.id))}>{t('selectAll')}</Button>
                                                    <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => setSelectedCalendarIds([])}>{t('deselectAll')}</Button>
                                                </div>
                                                <div className="space-y-1">
                                                    {calendarSedeGroups.sedeGroups.map((group) => {
                                                        const groupCalendarIds = group.calendars.map(c => c.id);
                                                        const selectedCount = groupCalendarIds.filter(id => selectedCalendarIds.includes(id)).length;
                                                        const allSelected = selectedCount === groupCalendarIds.length;
                                                        const someSelected = selectedCount > 0 && !allSelected;
                                                        return (
                                                            <div key={group.id}>
                                                                <label className="flex items-center gap-2 py-2 px-1 rounded-md hover:bg-muted/50 cursor-pointer">
                                                                    <Checkbox checked={someSelected ? 'indeterminate' : allSelected} onCheckedChange={(checked) => handleSelectSede(groupCalendarIds, !!checked)} />
                                                                    <span className="text-sm font-medium">{group.name}</span>
                                                                </label>
                                                                <div className="pl-6">
                                                                    {group.calendars.map((calendar) => (
                                                                        <label key={calendar.id} className="flex items-center justify-between py-2 px-1 rounded-md hover:bg-muted/50 cursor-pointer">
                                                                            <div className="flex items-center gap-2">
                                                                                <Checkbox checked={selectedCalendarIds.includes(calendar.id)} onCheckedChange={(checked) => handleSelectCalendar(calendar.id, !!checked)} />
                                                                                <span className="text-sm">{calendar.name}</span>
                                                                            </div>
                                                                            <div className="h-3 w-3 rounded-full" style={{ backgroundColor: calendar.color }} />
                                                                        </label>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                    {calendarSedeGroups.noSede.map((calendar) => (
                                                        <label key={calendar.id} className="flex items-center justify-between py-2 px-1 rounded-md hover:bg-muted/50 cursor-pointer">
                                                            <div className="flex items-center gap-2">
                                                                <Checkbox checked={selectedCalendarIds.includes(calendar.id)} onCheckedChange={(checked) => handleSelectCalendar(calendar.id, !!checked)} />
                                                                <span className="text-sm">{calendar.name}</span>
                                                            </div>
                                                            <div className="h-3 w-3 rounded-full" style={{ backgroundColor: calendar.color }} />
                                                        </label>
                                                    ))}
                                                </div>
                                            </div>

                                            <Separator />
                                        </>
                                    )}

                                    {/* Doctors section */}
                                    {showDoctorFilter && !isCustomMode && (
                                        <>
                                            <div>
                                                <h4 className="text-sm font-semibold mb-3">{t('doctors')}</h4>
                                                <div className="flex gap-2 mb-3">
                                                    <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => setSelectedDoctorIds(doctors.map(d => d.id))}>{t('selectAll')}</Button>
                                                    <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => setSelectedDoctorIds([])}>{t('deselectAll')}</Button>
                                                </div>
                                                <div className="space-y-1">
                                                    {doctors.map((doctor) => (
                                                        <label key={doctor.id} className="flex items-center gap-2 py-2 px-1 rounded-md hover:bg-muted/50 cursor-pointer">
                                                            <Checkbox checked={selectedDoctorIds.includes(doctor.id)} onCheckedChange={(checked) => handleSelectDoctor(doctor.id, !!checked)} />
                                                            <span className="text-sm">{doctor.name}</span>
                                                        </label>
                                                    ))}
                                                </div>
                                            </div>
                                            <Separator />
                                        </>
                                    )}

                                    {/* Grouping section (compact header only). Custom mobile
                                        is always grouped by consultorio, so it has no choice to expose. */}
                                    {breakpoint !== 'desktop' && !(isCustomMode && isMobile) && (
                                        <div className="space-y-3">
                                            <h4 className="text-sm font-semibold">{t('grouping.label')}</h4>
                                            <div className="space-y-1">
                                                {[
                                                    { value: 'none', label: t('grouping.options.none') },
                                                    { value: 'doctor', label: t('grouping.options.doctor') },
                                                    { value: 'calendar', label: t('grouping.options.calendar') }
                                                ].map((opt) => (
                                                    <button
                                                        key={opt.value}
                                                        className="flex items-center justify-between w-full py-2.5 px-1 rounded-md hover:bg-muted/50 cursor-pointer text-left"
                                                        onClick={() => setGroupBy(opt.value as CalendarGroupBy)}
                                                    >
                                                        <span className="text-sm">{opt.label}</span>
                                                        {groupBy === opt.value && <Check className="h-4 w-4 text-primary" />}
                                                    </button>
                                                ))}
                                            </div>
                                            <Separator />
                                        </div>
                                    )}

                                    {/* Settings section */}
                                    <div className="pt-2">
                                        <CalendarSettingsForm onSettingsChange={handleSettingsEditorChange} showTitle={true} sedes={sedes} value={calendarSettings ?? undefined} />
                                    </div>
                                </div>
                            }
                            extraActions={
                                <TooltipProvider>
                                    <div className="flex items-center gap-1.5">
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    variant={searchActive ? 'default' : 'outline'}
                                                    size={secondaryIconOnly ? 'icon' : 'sm'}
                                                    className={secondaryIconOnly ? (isMobile ? 'h-8 w-8 shrink-0' : 'h-10 w-10 shrink-0') : 'h-10 gap-1.5 shrink-0'}
                                                    data-help-id="appointments.btn.search" onClick={handleToggleSearch}
                                                 aria-label={tSearch('button')}>
                                                    <Search className="h-4 w-4 shrink-0" />
                                                    {!secondaryIconOnly && (
                                                        <span className="block w-[3.5rem] whitespace-normal text-left leading-[1.1] text-[11px]">{tSearch('button')}</span>
                                                    )}
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>{tSearch('button')}</TooltipContent>
                                        </Tooltip>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    variant={gapsActive ? 'default' : 'outline'}
                                                    size={secondaryIconOnly ? 'icon' : 'sm'}
                                                    className={secondaryIconOnly ? (isMobile ? 'h-8 w-8 shrink-0' : 'h-10 w-10 shrink-0') : 'h-10 gap-1.5 shrink-0'}
                                                    data-help-id="appointments.btn.gaps" onClick={handleToggleGaps}
                                                 aria-label={tGaps('button')}>
                                                    <CalendarSearch className="h-4 w-4 shrink-0" />
                                                    {!secondaryIconOnly && (
                                                        <span className="block w-[3.5rem] whitespace-normal text-left leading-[1.1] text-[11px]">{tGaps('button')}</span>
                                                    )}
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>{tGaps('button')}</TooltipContent>
                                        </Tooltip>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button data-help-id="appointments.btn.bulk"
                                                    variant={isBulkMode ? 'default' : 'outline'}
                                                    size={secondaryIconOnly ? 'icon' : 'sm'}
                                                    className={secondaryIconOnly ? (isMobile ? 'h-8 w-8 shrink-0' : 'h-10 w-10 shrink-0') : 'h-10 gap-1.5 shrink-0'}
                                                    onClick={handleToggleBulkMode}
                                                 aria-label={tBulk('toggleButton')}>
                                                    <Layers className="h-4 w-4 shrink-0" />
                                                    {!secondaryIconOnly && (
                                                        <span className="block w-[4.25rem] whitespace-normal text-left leading-[1.1] text-[11px]">{tBulk('toggleButton')}</span>
                                                    )}
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>{tBulk('toggleButton')}</TooltipContent>
                                        </Tooltip>
                                    </div>
                                </TooltipProvider>
                            }
                            primaryActions={
                                <>
                                    <DropdownMenu>
                                        <TooltipProvider>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button
                                                            data-help-id="appointments.btn.create-menu"
                                                            variant={isMobile ? "ghost" : "default"}
                                                            size={primaryIconOnly ? "icon" : "sm"}
                                                            className={primaryIconOnly ? (isMobile ? "h-8 w-8" : "h-10 w-10") : "h-10 gap-1.5"}
                                                        >
                                                            <PlusCircle className="h-4 w-4 shrink-0" />
                                                            {!primaryIconOnly && (
                                                                <>
                                                                    <span>{tGeneral('create')}</span>
                                                                    <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                                                                </>
                                                            )}
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                    {t('createSubtitle')}
                                                </TooltipContent>
                                            </Tooltip>
                                        </TooltipProvider>
                                        <DropdownMenuContent align="end" className="w-64 p-1.5">
                                            <DropdownMenuItem
                                                data-help-id="appointments.btn.new-appointment"
                                                className="cursor-pointer items-start gap-3 rounded-md p-3"
                                                onSelect={handleNewAppointmentClick}
                                            >
                                                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                                                    <CalendarPlus className="h-4 w-4" />
                                                </span>
                                                <span className="min-w-0">
                                                    <span className="block font-medium">{tReminders('createType.appointment')}</span>
                                                    <span className="block text-xs leading-snug text-muted-foreground">
                                                        {tReminders('createType.appointmentDescription')}
                                                    </span>
                                                </span>
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                className="cursor-pointer items-start gap-3 rounded-md p-3"
                                                data-help-id="appointments.btn.new-reminder" onSelect={handleNewReminderClick}
                                            >
                                                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-violet-100 text-violet-700">
                                                    <BellRing className="h-4 w-4" />
                                                </span>
                                                <span className="min-w-0">
                                                    <span className="block font-medium">{tReminders('createType.reminder')}</span>
                                                    <span className="block text-xs leading-snug text-muted-foreground">
                                                        {tReminders('createType.reminderDescription')}
                                                    </span>
                                                </span>
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                className="cursor-pointer items-start gap-3 rounded-md p-3"
                                                data-help-id="appointments.btn.new-note" onSelect={handleNewNoteClick}
                                            >
                                                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-sky-100 text-sky-700">
                                                    <FileText className="h-4 w-4" />
                                                </span>
                                                <span className="min-w-0">
                                                    <span className="block font-medium">{tReminders('createType.note')}</span>
                                                    <span className="block text-xs leading-snug text-muted-foreground">
                                                        {tReminders('createType.noteDescription')}
                                                    </span>
                                                </span>
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                    {isCustomMode && !isMobile && (
                                        <>
                                            <CalendarViewMenu
                                                view={currentView}
                                                onViewChange={(v) => { setCurrentView(v); setInlineDraft(null); }}
                                                sedeGroups={calendarSedeGroups.sedeGroups}
                                                noSede={calendarSedeGroups.noSede}
                                                selectedCalendarIds={selectedCalendarIds}
                                                onToggleCalendar={handleSelectCalendar}
                                                iconOnly={compactPrimaryActions}
                                            />
                                            <CalendarZoomMenu zoom={calendarZoom} onZoomChange={applyCalendarZoom} iconOnly={compactPrimaryActions} />
                                        </>
                                    )}
                                </>
                            }
                            extraActionsAfterToday={
                                <TooltipProvider>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button data-help-id="appointments.btn.print" onClick={() => setIsPrintScheduleOpen(true)} variant="ghost" size="icon" className={isMobile ? "h-8 w-8" : "h-10 w-10"} aria-label={t('printSchedule')}>
                                                <FileSpreadsheet className="h-4 w-4" />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            {t('printSchedule')}
                                        </TooltipContent>
                                    </Tooltip>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button data-help-id="appointments.btn.refresh" onClick={forceRefresh} variant="ghost" size="icon" disabled={isRefreshing} className={isMobile ? "h-8 w-8" : "h-10 w-10"} aria-label={t('refresh')}>
                                                <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            {t('refresh')}
                                        </TooltipContent>
                                    </Tooltip>
                                </TooltipProvider>
                            }
                            trailingActions={
                                !isMobile ? (
                                    <CalendarSettingsPopover onSettingsChange={handleSettingsEditorChange} sedes={sedes} value={calendarSettings ?? undefined} open={isSettingsPopoverOpen} onOpenChange={setIsSettingsPopoverOpen} />
                                ) : null
                            }
                        >
                            <div className="flex items-center gap-2">
                                {/* Mobile/tablet bulk mode bar — compact row shown below the normal header */}
                                {isBulkMode && breakpoint !== 'desktop' && (
                                    <div className="flex items-center gap-1.5 w-full py-0.5">
                                        <Checkbox
                                            checked={bulkSomeSelected ? 'indeterminate' : bulkAllSelected}
                                            onCheckedChange={(c) => handleSelectAllVisible(!!c)}
                                            className="shrink-0"
                                        />
                                        <span className="text-xs font-medium flex-1 min-w-0 truncate">
                                            {bulkSelectedIds.size > 0
                                                ? tBulk('selectedCount', { count: bulkSelectedIds.size })
                                                : tBulk('selectHint')}
                                        </span>
                                        {bulkSelectedIds.size > 0 && (
                                            <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => setBulkSelectedIds(new Set())}>
                                                <X className="h-3.5 w-3.5" />
                                            </Button>
                                        )}
                                        <Button
                                            size="sm"
                                            className="h-7 shrink-0 gap-1.5"
                                            disabled={bulkSelectedIds.size === 0}
                                            data-help-id="appointments.btn.bulk-reassign" onClick={() => setIsReassignDialogOpen(true)}
                                        >
                                            <Stethoscope className="h-3.5 w-3.5" />
                                            {breakpoint === 'tablet' && <span className="text-xs">{tBulk('reassignDoctor')}</span>}
                                        </Button>
                                        <Button variant="outline" size="icon" className="h-7 w-7 shrink-0" onClick={handleToggleBulkMode}>
                                            <X className="h-3.5 w-3.5" />
                                        </Button>
                                    </div>
                                )}
                                {breakpoint === 'desktop' && (
                                    <TooltipProvider>
                                    <div className="flex items-center gap-2">
                                        {!isCustomMode && (
                                            <Popover>
                                                {/* Short label; the full "Mostrar/Ocultar Calendarios" (+ selection
                                                    summary) lives in the tooltip. Collapses to icon-only with the
                                                    secondary tier, like the custom-mode buttons. */}
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <PopoverTrigger asChild>
                                                            <Button
                                                                variant="outline"
                                                                size={secondaryIconOnly ? 'icon' : 'sm'}
                                                                className={secondaryIconOnly ? 'h-10 w-10 shrink-0' : 'h-10 gap-1.5 shrink-0'}
                                                            >
                                                                <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                                                                {!secondaryIconOnly && (
                                                                    <>
                                                                        {t('calendars')}
                                                                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                                                    </>
                                                                )}
                                                            </Button>
                                                        </PopoverTrigger>
                                                    </TooltipTrigger>
                                                    <TooltipContent>
                                                        <p>{t('toggleCalendars')}</p>
                                                        {calendarsSubtitle && <p className="text-xs opacity-70">{calendarsSubtitle}</p>}
                                                    </TooltipContent>
                                                </Tooltip>
                                                <PopoverContent className="w-64 p-2">
                                                    <Command>
                                                        <CommandList>
                                                            <CommandGroup>
                                                                <CommandItem onSelect={() => setSelectedCalendarIds(calendars.map(c => c.id))}>{t('selectAll')}</CommandItem>
                                                                <CommandItem onSelect={() => setSelectedCalendarIds([])}>{t('deselectAll')}</CommandItem>
                                                                <hr className="my-2" />
                                                                {calendarSedeGroups.sedeGroups.map((group) => {
                                                                    const groupCalendarIds = group.calendars.map(c => c.id);
                                                                    const selectedCount = groupCalendarIds.filter(id => selectedCalendarIds.includes(id)).length;
                                                                    const allSelected = selectedCount === groupCalendarIds.length;
                                                                    const someSelected = selectedCount > 0 && !allSelected;
                                                                    return (
                                                                        <React.Fragment key={group.id}>
                                                                            <CommandItem onSelect={() => handleSelectSede(groupCalendarIds, !allSelected)} className="font-medium">
                                                                                <div className="flex items-center">
                                                                                    <Checkbox checked={someSelected ? 'indeterminate' : allSelected} className="pointer-events-none" />
                                                                                    <span className="ml-2">{group.name}</span>
                                                                                </div>
                                                                            </CommandItem>
                                                                            {group.calendars.map((calendar) => {
                                                                                const isSelected = selectedCalendarIds.includes(calendar.id);
                                                                                return (
                                                                                    <CommandItem key={calendar.id} onSelect={() => handleSelectCalendar(calendar.id, !isSelected)} className="pl-6">
                                                                                        <div className="flex items-center justify-between w-full">
                                                                                            <div className='flex items-center'>
                                                                                                <Checkbox checked={isSelected} className="pointer-events-none" />
                                                                                                <span className="ml-2">{calendar.name}</span>
                                                                                            </div>
                                                                                            <div className="h-4 w-4 rounded-full" style={{ backgroundColor: calendar.color }} />
                                                                                        </div>
                                                                                    </CommandItem>
                                                                                );
                                                                            })}
                                                                        </React.Fragment>
                                                                    );
                                                                })}
                                                                {calendarSedeGroups.noSede.length > 0 && (
                                                                    <>
                                                                        {calendarSedeGroups.sedeGroups.length > 0 && <hr className="my-2" />}
                                                                        {calendarSedeGroups.noSede.map((calendar) => {
                                                                            const isSelected = selectedCalendarIds.includes(calendar.id);
                                                                            return (
                                                                                <CommandItem key={calendar.id} onSelect={() => handleSelectCalendar(calendar.id, !isSelected)}>
                                                                                    <div className="flex items-center justify-between w-full">
                                                                                        <div className='flex items-center'>
                                                                                            <Checkbox checked={isSelected} className="pointer-events-none" />
                                                                                            <span className="ml-2">{calendar.name}</span>
                                                                                        </div>
                                                                                        <div className="h-4 w-4 rounded-full" style={{ backgroundColor: calendar.color }} />
                                                                                    </div>
                                                                                </CommandItem>
                                                                            );
                                                                        })}
                                                                    </>
                                                                )}
                                                            </CommandGroup>
                                                        </CommandList>
                                                    </Command>
                                                </PopoverContent>
                                            </Popover>
                                        )}
                                        {showDoctorFilter && !isCustomMode && (
                                            <Popover>
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <PopoverTrigger asChild>
                                                            <Button
                                                                variant="outline"
                                                                size={secondaryIconOnly ? 'icon' : 'sm'}
                                                                className={secondaryIconOnly ? 'h-10 w-10 shrink-0' : 'h-10 gap-1.5 shrink-0'}
                                                            >
                                                                <Users className="h-4 w-4 shrink-0 text-muted-foreground" />
                                                                {!secondaryIconOnly && (
                                                                    <>
                                                                        {t('doctors')}
                                                                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                                                    </>
                                                                )}
                                                            </Button>
                                                        </PopoverTrigger>
                                                    </TooltipTrigger>
                                                    <TooltipContent>
                                                        <p>{t('toggleDoctors')}</p>
                                                        {doctorsSubtitle && <p className="text-xs opacity-70">{doctorsSubtitle}</p>}
                                                    </TooltipContent>
                                                </Tooltip>
                                                <PopoverContent className="w-56 p-2">
                                                    <Command>
                                                        <CommandList>
                                                            <CommandGroup>
                                                                <CommandItem onSelect={() => setSelectedDoctorIds(doctors.map(d => d.id))}>{t('selectAll')}</CommandItem>
                                                                <CommandItem onSelect={() => setSelectedDoctorIds([])}>{t('deselectAll')}</CommandItem>
                                                                <hr className="my-2" />
                                                                {doctors.map((doctor) => {
                                                                    const isSelected = selectedDoctorIds.includes(doctor.id);
                                                                    return (
                                                                        <CommandItem key={doctor.id} onSelect={() => handleSelectDoctor(doctor.id, !isSelected)}>
                                                                            <div className="flex items-center">
                                                                                <Checkbox checked={isSelected} className="pointer-events-none" />
                                                                                <span className="ml-2">{doctor.name}</span>
                                                                            </div>
                                                                        </CommandItem>
                                                                    );
                                                                })}
                                                            </CommandGroup>
                                                        </CommandList>
                                                    </Command>
                                                </PopoverContent>
                                            </Popover>
                                        )}
                                    </div>
                                    </TooltipProvider>
                                )}
                            </div>

                        </Calendar>
                        </div>
                    </div>
                )}
            </CardContent>

            <BulkReassignDoctorDialog
                open={isReassignDialogOpen}
                onOpenChange={setIsReassignDialogOpen}
                doctors={doctors.filter(d => d.is_active)}
                selectedCount={bulkSelectedIds.size}
                onReassign={handleBulkReassign}
                isLoading={isReassignLoading}
            />

            <EnableSlotDialog
                target={enableSlotTarget}
                permissions={enableSlotPermissions}
                onOpenChange={(open) => { if (!open) setEnableSlotTarget(null); }}
                onEnabled={loadClinicExceptions}
                voiceControl={slotVoiceControl}
                onVoiceStatus={setSlotVoiceStatus}
            />

            <BlockSlotDialog
                target={blockSlotTarget}
                permissions={enableSlotPermissions}
                onOpenChange={(open) => { if (!open) setBlockSlotTarget(null); }}
                onBlocked={loadClinicExceptions}
                loadDayAppointments={loadDayAppointmentsForBlock}
                voiceControl={slotVoiceControl}
                onVoiceStatus={setSlotVoiceStatus}
            />

            <AppointmentFormDialog
                open={isCreateOpen}
                onOpenChange={handleOpenChange}
                editingAppointment={editingAppointment}
                mode={isReschedulingMode ? 'reschedule' : (editingAppointment ? 'edit' : 'create')}
                initialData={scheduleNextInitialData ?? slotInitialData ?? undefined}
                onSaveSuccess={handleSaveSuccess}
                calendars={calendars}
                doctors={doctors}
                doctorServiceMap={doctorServiceMap}
                doctorCalendarMap={doctorCalendarMap}
                checkCalendarAvailability={checkCalendarAvailability}
                checkDoctorAvailability={checkDoctorAvailability}
                isDateTimeBlocked={isDateTimeBlocked}
                onRequestRefresh={forceRefresh}
                rescheduleTo={isReschedulingMode ? voiceRescheduleTo : null}
                submitSignal={voiceSubmitSignal}
                voicePatch={voiceFormPatch}
                onVoiceSnapshot={handleVoiceFormSnapshot}
                onSavingChange={setIsDialogSaving}
                sedeName={sedeNameOf(editingAppointment)}
            />
            {voiceTreatmentPatient && (
                <QuickTreatmentDialog
                    open
                    onOpenChange={(open) => { if (!open) setVoiceTreatmentPatient(null); }}
                    mode="invoice"
                    patient={voiceTreatmentPatient}
                    onSaveSuccess={() => refreshCalendarDataRef.current()}
                />
            )}
            <PrintScheduleDialog
                open={isPrintScheduleOpen}
                onOpenChange={setIsPrintScheduleOpen}
                calendars={exportableCalendars}
                defaultCalendarId={activeCalendarId}
                voiceControl={exportVoiceControl}
                onVoiceStatus={setExportVoiceStatus}
            />
            <PatientCreateDialog
                open={inlineCreatePatient.open}
                onOpenChange={(o) => setInlineCreatePatient((s) => ({ ...s, open: o }))}
                initialName={inlineCreatePatient.initialName}
                showCancelAction={isCustomMode}
                withDependents
                onCreated={applyPatientToInlineDraft}
                // Cédula/teléfono de una ficha existente: recepción la elige y sigue con la cita.
                onSelectExisting={applyPatientToInlineDraft}
            />
            <AlertDialog
                open={isInlineDiscardConfirmOpen}
                onOpenChange={(open) => {
                    // Closing is explicit so the Escape that opened this guard
                    // cannot also dismiss it in the same keyboard interaction.
                    if (open) setIsInlineDiscardConfirmOpen(true);
                }}
            >
                <AlertDialogContent onEscapeKeyDown={(event) => event.preventDefault()}>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{tConfirmClose('title')}</AlertDialogTitle>
                    </AlertDialogHeader>
                    <AlertDialogDescription>{tConfirmClose('description')}</AlertDialogDescription>
                    <AlertDialogFooter>
                        <AlertDialogCancel onClick={() => setIsInlineDiscardConfirmOpen(false)}>
                            {tConfirmClose('cancel')}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            onClick={closeInlineDraft}
                        >
                            {tConfirmClose('confirm')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            {inlineFutureConfirm && (
                <FutureAppointmentsConfirmDialog
                    open={!!inlineFutureConfirm}
                    onOpenChange={(open) => { if (!open) setInlineFutureConfirm(null); }}
                    patientName={inlineFutureConfirm.patientName}
                    appointments={inlineFutureConfirm.appointments}
                    onConfirm={() => {
                        setInlineFutureConfirm(null);
                        skipInlineFutureCheckRef.current = true;
                        void saveInlineDraft.run();
                    }}
                    onCancel={() => setInlineFutureConfirm(null)}
                />
            )}
            <ReminderFormDialog
                open={isReminderFormOpen}
                onOpenChange={(open) => {
                    setIsReminderFormOpen(open);
                    if (!open) {
                        setEditingReminder(null);
                        setReminderInitialDate(null);
                        setReminderVoiceTitle(null);
                    }
                }}
                initialDate={reminderInitialDate}
                initialType={reminderInitialType}
                initialCalendarId={reminderInitialCalendarId}
                calendars={calendars}
                currentUserId={user?.id}
                scope={pendingScope}
                editingReminder={editingReminder}
                onSave={handleSaveReminder}
                initialTitle={reminderVoiceTitle}
                voiceControl={reminderVoiceControl}
                onVoiceStatus={setReminderVoiceStatus}
            />

            {clinicSessionAppointment && (
                <ClinicSessionDialog
                    open={isClinicSessionOpen}
                    onOpenChange={(open) => {
                        setIsClinicSessionOpen(open);
                        if (!open) setClinicSessionAppointment(null);
                    }}
                    onSave={handleSaveClinicSession}
                    userId={clinicSessionAppointment.patientId}
                    patientName={clinicSessionAppointment.patientName}
                    appointmentId={clinicSessionAppointment.id}
                    quoteId={clinicSessionAppointment.quote_id}
                    serviceName={clinicSessionAppointment.services && clinicSessionAppointment.services.length > 0
                        ? clinicSessionAppointment.services.map(s => s.name).join(', ')
                        : clinicSessionAppointment.service_name}
                    defaultDate={clinicSessionAppointment.start?.dateTime
                        ? parseISO(clinicSessionAppointment.start.dateTime.replace(/Z$/, ''))
                        : new Date(clinicSessionAppointment.date)}
                    showAttachments={true}
                    prefillData={{
                        doctor_id: clinicSessionAppointment.doctorId,
                        doctor_name: clinicSessionAppointment.doctorName,
                    }}
                    prefillTreatments={prefillTreatments}
                    existingSession={linkedSession ?? undefined}
                />
            )}

            <AlertDialog
                open={isDeleteAlertOpen}
                onOpenChange={(next) => {
                    // No cerrar con la cancelación en vuelo.
                    if (!next && isCancellingAppointment) return;
                    setIsDeleteAlertOpen(next);
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('createDialog.cancelAppointmentTitle')}</AlertDialogTitle>
                        <AlertDialogDescription>{t('createDialog.cancelAppointmentDescription', { serviceName: deletingAppointment?.service_name ?? '', date: deletingAppointment?.date ?? '' })}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogAction
                            onClick={(e) => { e.preventDefault(); void cancelAppointment.run(); }}
                            disabled={isCancellingAppointment}
                            className="bg-destructive hover:bg-destructive/90"
                        >
                            {isCancellingAppointment && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {t('AppointmentsColumns.cancel')}
                        </AlertDialogAction>
                        <AlertDialogCancel disabled={isCancellingAppointment} onClick={() => setIsDeleteAlertOpen(false)}>{t('createDialog.close')}</AlertDialogCancel>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Soft-delete confirmation for the right-click menu (same as the detail panel button) */}
            <AlertDialog
                open={!!softDeleteTarget}
                onOpenChange={(v) => {
                    if (!v && isSoftDeleting) return;
                    if (!v) setSoftDeleteTarget(null);
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{tPanel('deleteTitle')}</AlertDialogTitle>
                        <AlertDialogDescription>{tPanel('deleteDescription')}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isSoftDeleting}>{tPanel('deleteCancel')}</AlertDialogCancel>
                        <AlertDialogAction
                            data-help-id="appointments.btn.delete-confirm"
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            disabled={isSoftDeleting}
                            onClick={(e) => {
                                e.preventDefault();
                                const target = softDeleteTarget;
                                if (target) void handleSoftDelete(target);
                            }}
                        >
                            {isSoftDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {tPanel('deleteConfirm')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            <ReminderScopeDialog
                open={scopePrompt !== null}
                onOpenChange={(open) => { if (!open) setScopePrompt(null); }}
                action={scopePrompt?.action ?? 'edit'}
                onConfirm={(scope) => {
                    const target = scopePrompt?.reminder;
                    if (!target) return;
                    if (scopePrompt?.action === 'delete') void deleteReminderWithScope(target, scope);
                    else openReminderForm(target, scope);
                    setScopePrompt(null);
                }}
            />

            {isMobile ? (
                <>
                    <ReminderMobileSheet
                        reminder={liveReminderQuickView}
                        onClose={() => setReminderQuickView(null)}
                        calendarName={calendars.find((c) => String(c.id) === String(liveReminderQuickView?.calendar_id))?.name}
                        locale={locale}
                        isActionPending={!!liveReminderQuickView && (
                            isReminderActionPending(liveReminderQuickView)
                            || isColorChangePending({ ...liveReminderQuickView, kind: 'reminder' })
                        )}
                        onEdit={handleEditReminder}
                        onMarkDone={handleMarkReminderDone}
                        onDelete={handleDeleteReminder}
                        onColorChange={(reminder, colorId) => handleEventColorChange({ ...reminder, kind: 'reminder' }, colorId)}
                    />
                    <AppointmentMobileSheet
                        appointment={liveQuickViewAppointment}
                        onClose={() => setQuickView(null)}
                        locale={locale}
                        sedeName={sedeNameOf(liveQuickViewAppointment)}
                        doctors={doctors}
                        calendars={calendars}
                        canUpdateAppointments={canUpdateAppointments}
                        isUpdatingStatus={isUpdatingAppointmentStatus}
                        isRowActionPending={!!liveQuickViewAppointment && (
                            isReassignPending(liveQuickViewAppointment)
                            || isColorChangePending({ ...liveQuickViewAppointment, kind: 'appointment' })
                            || eventTimeAction.isPending(String(liveQuickViewAppointment.id))
                        )}
                        patientActions={{
                            onAccounts: canViewPatientStatement
                                ? (appointment) => openAccountStatement(appointment.patientId, appointment.patientName)
                                : undefined,
                            onClinicHistory: (appointment) => openPatientHistory(appointment.patientId, appointment.patientName),
                            onDocuments: (appointment) => openPatientDocuments(appointment.patientId, appointment.patientName),
                            onAppointments: (appointment) => openPatientAppointments(appointment.patientId, appointment.patientName),
                            onData: (appointment) => openPatientView({
                                userId: appointment.patientId,
                                userName: appointment.patientName,
                                userEmail: getEffectiveAppointmentContact(appointment).email,
                                userPhone: getEffectiveAppointmentContact(appointment).phone,
                                initialTab: 'info',
                            }),
                        }}
                        onEdit={handleEditAppointment}
                        onDelete={setSoftDeleteTarget}
                        onViewHistory={canViewAppointmentHistory ? setHistoryAppointment : undefined}
                        onStatusChange={handleStatusChange}
                        onRequestCustomCancellation={handleRequestCustomCancellation}
                        onColorChange={(appointment, colorId) => handleEventColorChange({ ...appointment, kind: 'appointment' }, colorId)}
                        onReassignDoctor={(appointment, doctorId) => {
                            const doctor = doctors.find((d) => String(d.id) === doctorId);
                            if (doctor) handleReassign(appointment, { doctor });
                        }}
                        onReassignCalendar={(appointment, calendarId) => {
                            const calendar = calendars.find((c) => String(c.id) === calendarId);
                            if (calendar) handleReassign(appointment, { calendar });
                        }}
                        onRetime={retimeAppointment}
                    />
                </>
            ) : (
                <>
                    {reminderQuickView?.anchorRect && (
                        <ReminderQuickView
                            reminder={reminderQuickView.reminder}
                            anchorRect={reminderQuickView.anchorRect}
                            calendarName={calendars.find((c) => String(c.id) === String(reminderQuickView.reminder.calendar_id))?.name}
                            locale={locale}
                            onClose={() => setReminderQuickView(null)}
                            onEdit={(reminder) => { setReminderQuickView(null); handleEditReminder(reminder); }}
                        />
                    )}
                    {quickView?.anchorRect && (
                        <AppointmentQuickView
                            appointment={quickView.appointment}
                            anchorRect={quickView.anchorRect}
                            locale={locale}
                            sedeName={sedeNameOf(quickView.appointment)}
                            onClose={() => setQuickView(null)}
                            onEdit={(appointment) => { setQuickView(null); handleEditAppointment(appointment); }}
                            onViewDetails={canViewAppointmentHistory ? (appointment) => {
                                setQuickView(null);
                                setHistoryAppointment(appointment);
                            } : undefined}
                        />
                    )}
                </>
            )}
            {historyAppointment && (
                <AppointmentHistorySheet
                    open={!!historyAppointment}
                    onOpenChange={(open) => { if (!open) setHistoryAppointment(null); }}
                    appointmentId={historyAppointment.id}
                    appointmentLabel={historyAppointment.patientName}
                />
            )}
            <AppointmentPanel
                open={isDetailViewOpen}
                onOpenChange={setIsDetailViewOpen}
                appointment={selectedAppointment}
                linkedSession={linkedSession}
                isLoadingLinkedSession={isLoadingLinkedSession}
                quoteOrder={quoteOrder}
                quoteInvoices={quoteInvoices}
                isLoadingQuoteInfo={isLoadingQuoteInfo}
                doctorColor={selectedAppointment?.doctorId ? (doctors.find(d => d.id === selectedAppointment.doctorId)?.color ?? undefined) : undefined}
                onEdit={handleEditAppointment}
                onColorChange={handleEventColorChange}
                onCreateQuote={handleCreateQuoteForAppointment}
                onDelete={handleSoftDelete}
                onCancel={handleCancel}
                onReschedule={handleReschedule}
                onOpenClinicSession={handleOpenClinicSession}
                onStatusChange={handleStatusChange}
                isUpdatingStatus={isUpdatingAppointmentStatus}
                onRequestCustomCancellation={handleRequestCustomCancellation}
                onBillingSuccess={() => { loadAppointments(); if (selectedAppointment?.quote_id) loadQuoteInfo(selectedAppointment.quote_id); }}
                doctors={doctors}
                calendars={calendars}
                onAppointmentUpdated={(updated) => {
                    setAppointments((prev) => prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)));
                    setSelectedAppointment((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
                    refreshCalendarDataRef.current();
                }}
            />
            <ReminderPanel
                open={isReminderPanelOpen}
                onOpenChange={setIsReminderPanelOpen}
                reminder={selectedReminder}
                currentUserId={user?.id}
                onEdit={handleEditReminder}
                onMarkDone={handleMarkReminderDone}
                onDelete={handleDeleteReminder}
            />
            <CancellationNoteDialog
                open={!!pendingCancellation}
                onOpenChange={(open) => { if (!open) setPendingCancellation(null); }}
                onConfirm={handleConfirmCustomCancellation}
            />
            <QuoteFormDialog
                open={isQuickQuoteOpen}
                onOpenChange={(open) => {
                    setIsQuickQuoteOpen(open);
                    if (!open) { setQuickQuotePatient(null); setQuickQuoteInitialItems(undefined); setPendingQuoteNotifId(undefined); setQuoteLinkTarget(null); }
                }}
                initialData={{ user: quickQuotePatient }}
                initialItems={quickQuoteInitialItems}
                onSaveSuccess={() => setIsQuickQuoteOpen(false)}
                onQuoteCreated={(quote) => {
                    if (pendingQuoteNotifId) {
                        markSessionAction(pendingQuoteNotifId, 'quote');
                        setPendingQuoteNotifId(undefined);
                    }
                    // Link the freshly created quote to the originating appointment.
                    if (quoteLinkTarget && quote?.id) {
                        handleLinkQuote(quoteLinkTarget, quote);
                        setQuoteLinkTarget(null);
                    }
                }}
            />
            <InvoiceFormDialog
                isOpen={isInvoiceFormOpen}
                onOpenChange={(open) => {
                    setIsInvoiceFormOpen(open);
                    if (!open) { setInvoicePatient(null); setInvoiceInitialItems(undefined); setPendingInvoiceNotifId(undefined); setInvoiceLinkTarget(null); }
                }}
                onInvoiceCreated={(invoiceId) => {
                    if (pendingInvoiceNotifId) {
                        markSessionAction(pendingInvoiceNotifId, 'invoice');
                        setPendingInvoiceNotifId(undefined);
                    }
                    // Link the freshly created invoice to the originating appointment.
                    if (invoiceLinkTarget && invoiceId) {
                        linkInvoiceToAppointment(invoiceId, invoiceLinkTarget.id).then(() => {
                            setAppointments((prev) => prev.map((a) => (a.id === invoiceLinkTarget.id ? { ...a, invoice_id: invoiceId } : a)));
                            refreshCalendarDataRef.current();
                        });
                        setInvoiceLinkTarget(null);
                    }
                    setIsInvoiceFormOpen(false);
                }}
                isSales={true}
                initialUser={invoicePatient ?? undefined}
                initialItems={invoiceInitialItems}
            />

            {/* Notification panel action deep-link */}
            <React.Suspense fallback={null}>
                <NotificationActDeepLink
                    onQuote={handleNotifQuote}
                    onSchedule={handleNotifSchedule}
                    onInvoice={handleNotifInvoice}
                />
            </React.Suspense>
        </Card>
    );
}
