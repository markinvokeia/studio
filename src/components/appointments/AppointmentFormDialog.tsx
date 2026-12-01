
'use client';

import { QuoteFormDialog } from '@/components/sales/quotes/QuoteFormDialog';
import { ClinicSessionDialog, ClinicSessionFormData } from '@/components/clinic-session-dialog';
import { useAppointmentReschedule } from '@/hooks/use-appointment-reschedule';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { UserSelector } from '@/components/ui/user-selector';
import { PatientCreateDialog } from '@/components/patients/patient-create-dialog';
import {
    Dialog,
    DialogBody,
    DialogCancelButton,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { DatePickerInput } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { API_ROUTES } from '@/constants/routes';
import { useToast } from '@/hooks/use-toast';
import { TechnicianPicker } from '@/components/appointments/technician-picker';
import { StudyOrderPicker } from '@/components/study-orders/study-order-picker';
import { logStudyOrderAppointmentUpdated } from '@/services/study-orders';
import { assignAppointmentTechnician } from '@/services/technicians';
import { useStudyOrderScheduling } from '@/stores/study-order-scheduling-store';
import { Appointment, Calendar as CalendarType, PatientSession, Quote, QuoteItem, Service, TreatmentSequence, TreatmentSequenceStepStatus, User as UserType } from '@/lib/types';
import { cn, formatDisplayDate, toLocalISOString } from '@/lib/utils';
import { getOwnAppointmentColor } from '@/lib/appointment-color';
import { useAuth } from '@/context/AuthContext';
import api, { REQUEST_TIMEOUT_MS, isTimeoutError } from '@/services/api';
import { getErrorMessage } from '@/lib/error-utils';
import { markLocallyCreated } from '@/hooks/use-appointment-status';
import { useAsyncAction } from '@/hooks/use-async-action';
import { getSalesServices, fetchServicesByIds } from '@/services/services';
import { sumServicesDuration, withServiceDurations } from '@/lib/appointment-duration';
import { TreatmentPlanReviewDialog } from '@/components/appointments/TreatmentPlanReviewDialog';
import { FutureAppointmentsConfirmDialog } from '@/components/appointments/future-appointments-confirm-dialog';
import { fetchFuturePatientAppointments, type FuturePatientAppointment } from '@/services/appointments';
import { getServicesByQuoteId, getQuoteItems } from '@/services/quotes';
import { addMinutes, differenceInMinutes, format, isValid, parse, parseISO } from 'date-fns';
import { AlertTriangle, CalendarDays, Check, ChevronsUpDown, ClipboardList, Clock, FileText, FilePlus, Link2, Loader2, MapPin, Plus, Stethoscope, UserRound, X } from 'lucide-react';

import { usePatientLedgerSheet } from '@/stores/patient-ledger-sheet-store';
import { usePatientView } from '@/stores/patient-view-store';
import { usePermissions } from '@/hooks/usePermissions';
import { PATIENT_FINANCIAL_VIEW_PERMISSIONS, PATIENTS_PERMISSIONS, SALES_PERMISSIONS, BUSINESS_CONFIG_PERMISSIONS } from '@/constants/permissions';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { getClinicCurrency } from '@/stores/clinic-info-store';

interface WorkflowStep {
    id: number | string;
    position: number;
    step_name: string;
    offset_min_days: number;
    offset_max_days: number;
    duration_minutes?: number;
    is_lab_dependent: boolean;
    notes?: string;
}

interface AppointmentFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    editingAppointment?: Appointment | null;
    /** When 'reschedule', the dialog reuses editingAppointment as a template
     *  but submits via the reschedule endpoint (cancel old + create new). */
    mode?: 'create' | 'edit' | 'reschedule';
    initialData?: {
        user?: UserType | null;
        services?: Service[];
        doctor?: UserType | null;
        calendar?: CalendarType | null;
        date?: string;
        time?: string;
        summary?: string;
        description?: string;
        notes?: string;
        quote?: Quote | null;
    };
    readOnlyFields?: {
        user?: boolean;
        services?: boolean;
        quote?: boolean;
        doctor?: boolean;
        date?: boolean;
    };
    onSaveSuccess?: (savedAppointment: any, selectedDate: Date) => void;
    calendars?: CalendarType[];
    doctors?: UserType[];
    doctorServiceMap?: Map<string, Service[]>;
    /** Calendars each doctor is granted access to (by doctor id). When provided,
     *  the calendar picker is limited to the selected doctor's accessible calendars. */
    doctorCalendarMap?: Map<string, CalendarType[]>;
    checkCalendarAvailability?: boolean;
    checkDoctorAvailability?: boolean;
    userQuotes?: Quote[];
    /** When "block out-of-office hours" is on, returns true if the given start
     *  time falls outside the calendar's working hours (optionally scoped to a
     *  calendar). Save is blocked with an error when it returns true. */
    isDateTimeBlocked?: (start: Date, calendarId?: string) => boolean;
    /** Refresca los datos de la agenda. Se llama cuando un guardado hace timeout,
     *  porque el backend pudo haberlo aplicado igual. */
    onRequestRefresh?: () => void;
}

/** Firma de un conjunto de servicios (ids ordenados) para saber si cambió. */
function getServicesSignature(services: Pick<Service, 'id'>[]): string {
    return services.map(s => String(s.id)).sort().join(',');
}

export function AppointmentFormDialog({
    open,
    onOpenChange,
    editingAppointment,
    mode,
    initialData,
    readOnlyFields,
    onSaveSuccess,
    calendars = [],
    doctors: allDoctors = [],
    doctorServiceMap = new Map(),
    doctorCalendarMap = new Map(),
    checkCalendarAvailability = false,
    checkDoctorAvailability = false,
    userQuotes: externalUserQuotes,
    isDateTimeBlocked,
    onRequestRefresh,
}: AppointmentFormDialogProps) {
    const t = useTranslations('AppointmentsPage');
    const tColumns = useTranslations('AppointmentsColumns');
    const tGeneral = useTranslations('General');
    const tToasts = useTranslations('AppointmentsPage.toasts');
    const tCommon = useTranslations('Common');
    const tQuotes = useTranslations('QuotesPage');
    const tReschedule = useTranslations('AppointmentReschedule');
    const { user: currentUser } = useAuth();
    const { toast } = useToast();
    /** Mensaje legible de un error de guardado; traduce el timeout al texto estándar
     *  (que avisa que el cambio pudo haberse guardado igual). */
    const describeError = React.useCallback(
        (error: unknown, fallback: string) => (isTimeoutError(error) ? tCommon('timeoutError') : getErrorMessage(error) || fallback),
        [tCommon],
    );
    const { reschedule } = useAppointmentReschedule();
    const { open: openAccountStatement } = usePatientLedgerSheet();
    const { open: openPatientView, lastUpdatedPatient } = usePatientView();
    const { hasAnyPermission, hasPermission } = usePermissions();
    // "Ver estado de cuenta" abre el ledger financiero consolidado del paciente.
    const canViewStatement = hasAnyPermission([...PATIENT_FINANCIAL_VIEW_PERMISSIONS]);
    // La creación al vuelo es un alta de servicio con otra puerta de entrada, así que pide
    // el mismo permiso que el alta desde el catálogo. Ocultar el botón es UX: quien manda
    // es el backend, que tiene que rechazar el upsert sin SALES_SERVICES_CREATE.
    const canCreateService = hasPermission(SALES_PERMISSIONS.SERVICES_CREATE);
    // Alta de paciente con el formulario completo (cédula incluida), que detecta fichas con la
    // misma cédula/teléfono y deja elegir la existente. Sin el permiso queda el alta rápida.
    const canCreatePatient = hasPermission(PATIENTS_PERMISSIONS.CREATE);
    const [createPatient, setCreatePatient] = React.useState<{ open: boolean; initialName: string }>({ open: false, initialName: '' });
    const tAccount = useTranslations('AccountStatement');
    const tPanelAccount = useTranslations('AppointmentPanel');
    const isReschedule = mode === 'reschedule';
    const [hasBeenEdited, setHasBeenEdited] = React.useState(false);
    // Al editar: servicios con los que se abrió la cita y si la hora de fin ya
    // pasó a seguir a los servicios (ver el efecto de `calculatedEndTime`).
    const editServicesBaselineRef = React.useRef('');
    const followServicesDurationRef = React.useRef(false);

    // Outstanding-debt indicator for the selected patient (per currency).
    const [patientDebt, setPatientDebt] = React.useState<{ currency: string; amount: number }[]>([]);

    // Form State
    /**
     * Orden de estudio a la que pertenece esta cita. Arranca con la del store
     * cuando se llegó desde "Agendar" en una orden, y el operario puede
     * cambiarla o quitarla desde el selector.
     */
    const { context: studyOrderContext } = useStudyOrderScheduling();
    const [studyOrderId, setStudyOrderId] = React.useState<string | null>(null);
    /**
     * Técnico que ejecuta. Se guarda en un paso aparte, después del upsert: el
     * flujo de citas es el monolito compartido de la agenda y no escribe esta
     * columna. Mismo patrón que la orden de estudio.
     */
    const [technicianId, setTechnicianId] = React.useState<string | null | undefined>(undefined);

    /**
     * Con una operación de agendado en curso, paciente, orden y doctor quedan
     * fijados. El operario va a probar calendarios, sedes y horarios hasta dar
     * con el mejor hueco, y en ese ir y venir es fácil cambiar por accidente a
     * quién pertenece la cita. Los servicios siguen editables: puede hacer
     * falta agendar sólo parte de la orden en este turno.
     *
     * La salida es "Cancelar operación" en el aviso, que es explícita.
     */
    const canAssignTechnician = hasPermission(BUSINESS_CONFIG_PERMISSIONS.APPOINTMENT_ASSIGN_TECHNICIAN);

    const isStudyOrderLocked = !!studyOrderContext;
    /** El doctor sólo se fija si la orden trae derivador; si no, hay que poder elegirlo. */
    const isDoctorLocked = isStudyOrderLocked && !!studyOrderContext?.doctorId;

    // Al abrir se adopta la orden de la operación en curso, si la hay. Se hace
    // en un efecto y no en el estado inicial porque el diálogo se monta una vez
    // y se reabre muchas.
    React.useEffect(() => {
        if (!open) return;
        setStudyOrderId(studyOrderContext?.orderId ?? null);
    }, [open, studyOrderContext?.orderId]);

    const [appointment, setAppointment] = React.useState({
        user: null as UserType | null,
        services: [] as Service[],
        doctor: null as UserType | null,
        calendar: null as CalendarType | null,
        date: format(new Date(), 'yyyy-MM-dd'),
        time: format(new Date(), 'HH:mm'),
        endTime: '',
        notes: '',
        // Título del evento. Solo se muestra y se edita en las citas importadas de
        // Google Calendar; en el resto se autogenera a partir de paciente + servicios.
        summary: '',
        quote: null as Quote | null,
        // "Sin turno (atendido en el momento)". `undefined` al editar una cita cuyo
        // listado no trajo el dato: no se manda y el backend conserva el valor.
        isWalkIn: false as boolean | undefined,
    });

    const [errors, setErrors] = React.useState<string[]>([]);

    /** Paciente elegido en el selector, creado o tomado de una ficha existente al darlo de alta. */
    const applyPatient = (user: UserType) => {
        setHasBeenEdited(true);
        setAppointment(prev => {
            const next = { ...prev, user };
            // Patient's default doctor — only when no doctor was chosen yet,
            // so it never overrides a manual selection.
            if (!prev.doctor && user.doctor_id) {
                const defaultDoctor = allDoctors.find(d => String(d.id) === String(user.doctor_id))
                    ?? (user.doctor_name
                        ? { id: String(user.doctor_id), name: user.doctor_name, email: '', phone_number: '', is_active: true, avatar: '' } as UserType
                        : null);
                if (defaultDoctor) {
                    next.doctor = defaultDoctor;
                    if (!prev.calendar && defaultDoctor.calendar_source_id) {
                        const defaultCalendar = calendars.find(c => String(c.id) === String(defaultDoctor.calendar_source_id)) ?? null;
                        if (defaultCalendar) next.calendar = defaultCalendar;
                    }
                }
            }
            return next;
        });
        setErrors(prev => prev.filter(err => err !== 'user'));
    };

    const [originalCalendarId, setOriginalCalendarId] = React.useState<string | undefined>(undefined);

    // Citas traídas de Google Calendar: no tienen paciente ni tratamientos, así que su
    // summary (el título del evento) es el único dato real y se edita a mano.
    const isImportedFromGoogle = editingAppointment?.imported_from_google === true;
    const [availabilityStatus, setAvailabilityStatus] = React.useState<'idle' | 'checking' | 'available' | 'unavailable'>('idle');
    const [suggestedTimes, setSuggestedTimes] = React.useState<any[]>([]);

    // Search States
    const [isServiceSearchOpen, setServiceSearchOpen] = React.useState(false);
    const [serviceSearchQuery, setServiceSearchQuery] = React.useState('');
    const [serviceSearchResults, setServiceSearchResults] = React.useState<Service[]>([]);
    const [isSearchingServices, setIsSearchingServices] = React.useState(false);
    const [isCreatingService, setIsCreatingService] = React.useState(false);
    const [isSavingService, setIsSavingService] = React.useState(false);

    const [isDoctorSearchOpen, setDoctorSearchOpen] = React.useState(false);
    const [doctorSearchQuery, setDoctorSearchQuery] = React.useState('');

    const [isCalendarSearchOpen, setCalendarSearchOpen] = React.useState(false);

    // Quote selection states
    const [isQuoteSearchOpen, setQuoteSearchOpen] = React.useState(false);
    const [userQuotes, setUserQuotes] = React.useState<Quote[]>(externalUserQuotes || []);
    const [isLoadingQuotes, setIsLoadingQuotes] = React.useState(false);
    const [isLoadingQuoteServices, setIsLoadingQuoteServices] = React.useState(false);
    const [isQuickQuoteOpen, setIsQuickQuoteOpen] = React.useState(false);

    // Clinic session states
    const [linkedSession, setLinkedSession] = React.useState<PatientSession | null>(null);
    const [isLoadingLinkedSession, setIsLoadingLinkedSession] = React.useState(false);
    const [isSessionDialogOpen, setIsSessionDialogOpen] = React.useState(false);
    const [createSessionOnSave, setCreateSessionOnSave] = React.useState(false);
    const [pendingSaveResult, setPendingSaveResult] = React.useState<{ result: any; startDateTime: Date } | null>(null);
    const [hasPendingSession, setHasPendingSession] = React.useState(false);
    // NEW: Pending appointment data when creating with session
    const [pendingAppointmentPayload, setPendingAppointmentPayload] = React.useState<any>(null);

    // Workflow service steps
    const [workflowSteps, setWorkflowSteps] = React.useState<WorkflowStep[]>([]);
    const [isLoadingWorkflowSteps, setIsLoadingWorkflowSteps] = React.useState(false);

    // Treatment plan review dialog
    const [pendingSequence, setPendingSequence] = React.useState<TreatmentSequence | null>(null);
    const [firstAppointmentId, setFirstAppointmentId] = React.useState<string | undefined>(undefined);
    const [isPlanReviewOpen, setIsPlanReviewOpen] = React.useState(false);
    const [pendingWorkflowSaveResult, setPendingWorkflowSaveResult] = React.useState<{ result: any; startDateTime: Date } | null>(null);
    const pendingWorkflowCallbackInvokedRef = React.useRef(false);

    // Future-appointments confirmation: when creating an appointment for a patient
    // who already has upcoming appointments, ask the user to confirm before saving.
    const [futureConfirm, setFutureConfirm] = React.useState<{ appointments: FuturePatientAppointment[]; patientName: string } | null>(null);
    const skipFutureCheckRef = React.useRef(false);

    const flushPendingWorkflowSaveSuccess = React.useCallback(() => {
        if (pendingWorkflowCallbackInvokedRef.current) return;
        if (pendingWorkflowSaveResult && onSaveSuccess) {
            pendingWorkflowCallbackInvokedRef.current = true;
            onSaveSuccess(pendingWorkflowSaveResult.result, pendingWorkflowSaveResult.startDateTime);
        }
    }, [pendingWorkflowSaveResult, onSaveSuccess]);

    // Fetch steps whenever the selected workflow service changes
    React.useEffect(() => {
        const wf = appointment.services.find(s => s.service_type === 'workflow');
        if (!wf) { setWorkflowSteps([]); return; }
        let cancelled = false;
        setIsLoadingWorkflowSteps(true);
        api.get(API_ROUTES.SERVICES_STEPS, { service_id: wf.id }).then((res: any) => {
            if (cancelled) return;
            const raw: any[] = Array.isArray(res) ? res
                : Array.isArray(res?.[0]?.items) ? res[0].items
                    : Array.isArray(res?.items) ? res.items
                        : [];
            setWorkflowSteps(
                raw
                    .filter((s: any) => s.id != null) // discard empty placeholder rows some backends return
                    .map((s: any) => ({
                        id: s.id,
                        position: s.position ?? 1,
                        step_name: s.step_name ?? '',
                        offset_min_days: s.offset_min_days ?? 0,
                        offset_max_days: s.offset_max_days ?? 0,
                        duration_minutes: s.duration_minutes ?? 60,
                        is_lab_dependent: s.is_lab_dependent ?? false,
                        notes: s.notes ?? '',
                    }))
                    .sort((a, b) => a.position - b.position)
            );
            setIsLoadingWorkflowSteps(false);
        }).catch(() => { if (!cancelled) { setWorkflowSteps([]); setIsLoadingWorkflowSteps(false); } });
        return () => { cancelled = true; };
    }, [appointment.services]);

    // Quote items for prefilling treatments in clinic session
    const [sessionQuoteItems, setSessionQuoteItems] = React.useState<QuoteItem[]>([]);

    // Load quote items when a quote is selected (for prefilling session treatments)
    React.useEffect(() => {
        const loadQuoteItems = async () => {
            const quoteId = appointment.quote?.id || editingAppointment?.quote_id;
            if (!quoteId) {
                setSessionQuoteItems([]);
                return;
            }
            try {
                const items = await getQuoteItems(quoteId);
                setSessionQuoteItems(items);
            } catch (error) {
                console.error('Failed to load quote items for session:', error);
                setSessionQuoteItems([]);
            }
        };
        loadQuoteItems();
    }, [appointment.quote?.id, editingAppointment?.quote_id]);

    // "Ver paciente" (arriba) abre el sheet de datos del paciente apilado sobre este
    // diálogo. `appointment.user` es una copia local tomada al seleccionar el paciente,
    // así que sin esto el formulario seguía mostrando el nombre/email/teléfono viejo
    // tras editar y guardar esos datos, hasta cerrar y reabrir la cita.
    React.useEffect(() => {
        if (!lastUpdatedPatient || !appointment.user || appointment.user.id !== lastUpdatedPatient.id) return;
        setAppointment(prev => (prev.user ? { ...prev, user: { ...prev.user, ...lastUpdatedPatient } } : prev));
    }, [lastUpdatedPatient]);

    // Compute prefillTreatments from quote items, filtered to only the services still in the appointment
    const prefillTreatments = React.useMemo(() => {
        const selectedServiceIds = new Set(appointment.services.map(s => s.id));
        return sessionQuoteItems
            .filter(item => selectedServiceIds.has(String(item.service_id)))
            .map(item => {
                const toothNum = item.tooth_number != null ? Number(item.tooth_number) : null;
                return {
                    numero_diente: toothNum != null && !isNaN(toothNum) && toothNum > 0 ? toothNum : null,
                    descripcion: item.service_name,
                };
            });
    }, [sessionQuoteItems, appointment.services]);

    // Load user quotes when user changes
    React.useEffect(() => {
        const loadUserQuotes = async () => {
            if (!appointment.user?.id) {
                setUserQuotes([]);
                setAppointment(prev => ({ ...prev, quote: null }));
                return;
            }

            // If external quotes are provided, use them
            if (externalUserQuotes) {
                setUserQuotes(externalUserQuotes);
                return;
            }

            setIsLoadingQuotes(true);
            try {
                const data = await api.get(API_ROUTES.USER_QUOTES, { user_id: appointment.user.id });
                const raw = Array.isArray(data) ? data : (data.user_quotes || data.data || data.result || []);
                const quotes: Quote[] = raw.map((q: any) => ({
                    id: q.id ? String(q.id) : `qt_${Math.random().toString(36).substr(2, 9)}`,
                    doc_no: q.doc_no || 'N/A',
                    user_id: q.user_id || appointment.user!.id,
                    total: Number(q.total_presupuesto ?? q.total ?? 0),
                    status: q.status || 'draft',
                    payment_status: q.payment_status || 'unpaid',
                    billing_status: q.billing_status || 'not_invoiced',
                    currency: q.currency || getClinicCurrency(),
                    exchange_rate: q.exchange_rate || 1,
                    notes: q.notes || '',
                    createdAt: q.createdAt || q.created_at || new Date().toISOString().split('T')[0],
                }));
                setUserQuotes(quotes);

                // If there's a pre-selected quote, update it with full data from the loaded quotes
                if (appointment.quote?.id) {
                    const fullQuote = quotes.find(q => q.id === appointment.quote?.id);
                    if (fullQuote) {
                        setAppointment(prev => ({ ...prev, quote: fullQuote }));
                    }
                }
            } catch (error) {
                console.error('Failed to load user quotes:', error);
                setUserQuotes([]);
            } finally {
                setIsLoadingQuotes(false);
            }
        };

        loadUserQuotes();
    }, [appointment.user?.id, externalUserQuotes]);

    // Load the selected patient's outstanding debt to surface it inline.
    React.useEffect(() => {
        const userId = appointment.user?.id;
        if (!userId) { setPatientDebt([]); return; }
        let active = true;
        api.get(API_ROUTES.USER_FINANCIAL, { user_id: userId })
            .then((raw: any) => {
                if (!active) return;
                const fin = Array.isArray(raw) ? raw[0] : raw;
                const byCurrency = fin?.financial_data ?? {};
                const debts = Object.entries(byCurrency)
                    .map(([currency, d]: [string, any]) => ({ currency, amount: Number(d?.current_debt ?? 0) }))
                    .filter((d) => d.amount > 0);
                setPatientDebt(debts);
            })
            .catch(() => { if (active) setPatientDebt([]); });
        return () => { active = false; };
    }, [appointment.user?.id]);

    // Initialize/Reset form
    React.useEffect(() => {
        if (open) {
            setErrors([]);
            setHasBeenEdited(false);
            setCreateSessionOnSave(false);
            setPendingSaveResult(null);
            setHasPendingSession(false);
            setPendingAppointmentPayload(null);
            if (!editingAppointment) {
                setLinkedSession(null);
            }
            if (editingAppointment) {
                let foundCalendar = calendars.find(c => String(c.id) === String(editingAppointment.calendar_source_id));
                if (!foundCalendar) {
                    foundCalendar = calendars.find(c => c.name === editingAppointment.calendar_name);
                }

                const initialServices = editingAppointment.services || [];
                // La duración guardada se respeta hasta que el usuario cambie los
                // servicios; desde ahí la hora de fin sigue a los servicios.
                editServicesBaselineRef.current = getServicesSignature(initialServices);
                followServicesDurationRef.current = false;
                // El listado de citas no siempre trae la duración de cada servicio:
                // sin ella, agregar o quitar uno calcularía mal el total.
                if (initialServices.some(s => !s.duration_minutes)) {
                    withServiceDurations(initialServices).then(enriched => {
                        const durations = new Map(enriched.map(s => [String(s.id), s.duration_minutes]));
                        setAppointment(prev => ({
                            ...prev,
                            services: prev.services.map(s => {
                                const duration = durations.get(String(s.id));
                                return !s.duration_minutes && duration ? { ...s, duration_minutes: duration } : s;
                            }),
                        }));
                    });
                }

                setAppointment({
                    // Sin paciente asignado (típico de las citas importadas de Google) el
                    // selector tiene que verse vacío, no con el 'N/A' que deja el mapeo.
                    user: editingAppointment.patientId
                        ? {
                            id: editingAppointment.patientId,
                            name: editingAppointment.patientName,
                            email: editingAppointment.patientEmail || '',
                            phone_number: editingAppointment.patientPhone || '',
                            is_active: true, avatar: ''
                        }
                        : null,
                    services: initialServices,
                    doctor: editingAppointment.doctorId ? {
                        id: editingAppointment.doctorId,
                        name: editingAppointment.doctorName || '',
                        email: editingAppointment.doctorEmail || '',
                        phone_number: '',
                        is_active: true, avatar: ''
                    } : null,
                    calendar: foundCalendar || null,
                    date: editingAppointment.date || '',
                    time: editingAppointment.time || '',
                    endTime: editingAppointment.end ? format(parseISO(editingAppointment.end.dateTime.replace(/Z$/, '')), 'HH:mm') : '',
                    notes: editingAppointment.notes || '',
                    // El mapper rellena el summary con el placeholder "Ninguno" cuando
                    // la cita no trae uno; en el campo eso tiene que verse vacío.
                    summary: editingAppointment.summary && editingAppointment.summary !== t('createDialog.none')
                        ? editingAppointment.summary
                        : '',
                    quote: editingAppointment.quote_id ? {
                        id: editingAppointment.quote_id,
                        doc_no: editingAppointment.quote_doc_no || '',
                        user_id: editingAppointment.patientId,
                        total: 0,
                        status: 'draft',
                        payment_status: 'unpaid',
                        billing_status: 'not_invoiced',
                        createdAt: '',
                    } : null,
                    isWalkIn: editingAppointment.is_walk_in,
                });
                setOriginalCalendarId(editingAppointment.calendar_source_id ?? '');
                loadLinkedSession(editingAppointment);
            } else if (initialData) {
                const initialUser = initialData.user || null;
                // Patient's default doctor (e.g. "create appointment" from the
                // patient view) — only when no doctor was provided explicitly.
                let initialDoctor = initialData.doctor || null;
                let initialCalendar = initialData.calendar || null;
                if (!initialDoctor && initialUser?.doctor_id) {
                    initialDoctor = allDoctors.find(d => String(d.id) === String(initialUser.doctor_id))
                        ?? (initialUser.doctor_name
                            ? { id: String(initialUser.doctor_id), name: initialUser.doctor_name, email: '', phone_number: '', is_active: true, avatar: '' } as UserType
                            : null);
                    if (initialDoctor && !initialCalendar && initialDoctor.calendar_source_id) {
                        initialCalendar = calendars.find(c => String(c.id) === String(initialDoctor!.calendar_source_id)) ?? null;
                    }
                }
                setAppointment({
                    user: initialUser,
                    services: initialData.services || [],
                    doctor: initialDoctor,
                    calendar: initialCalendar,
                    date: initialData.date || format(new Date(), 'yyyy-MM-dd'),
                    time: initialData.time || format(new Date(), 'HH:mm'),
                    endTime: '',
                    notes: initialData.notes || '',
                    summary: initialData.summary || '',
                    quote: initialData.quote || null,
                    isWalkIn: false,
                });
                setOriginalCalendarId(undefined);
            } else {
                // Igual que la tarjeta inline: con una operación de agendado en
                // curso, un alta nueva arranca con el paciente de la orden. Si no,
                // cerrar y reabrir el diálogo perdía el paciente mientras el
                // cartel seguía diciendo que se agenda para esa orden.
                const scheduling = useStudyOrderScheduling.getState().context;
                const schedulingUser = scheduling?.patientId
                    ? ({
                        id: scheduling.patientId,
                        name: scheduling.patientName,
                        email: '',
                        phone_number: '',
                        is_active: true,
                        avatar: '',
                    } as UserType)
                    : null;
                // El doctor de la cita es el derivador de la orden.
                const schedulingDoctor = scheduling?.doctorId
                    ? (allDoctors.find(d => String(d.id) === String(scheduling.doctorId))
                        ?? ({
                            id: scheduling.doctorId,
                            name: scheduling.doctorName ?? '',
                            email: '',
                            phone_number: '',
                            is_active: true,
                            avatar: '',
                        } as UserType))
                    : null;
                setAppointment({
                    user: schedulingUser,
                    services: [],
                    doctor: schedulingDoctor,
                    calendar: null,
                    date: format(new Date(), 'yyyy-MM-dd'),
                    time: format(new Date(), 'HH:mm'),
                    endTime: '',
                    notes: '',
                    summary: '',
                    quote: null,
                    isWalkIn: false,
                });
                setOriginalCalendarId(undefined);
            }
        }
    }, [open, editingAppointment, initialData, calendars]);

    // Service Search Logic
    React.useEffect(() => {
        const handler = setTimeout(async () => {
            if (!isServiceSearchOpen && serviceSearchQuery.length === 0) {
                setServiceSearchResults([]);
                return;
            }
            setIsSearchingServices(true);
            try {
                const result = await getSalesServices({ search: serviceSearchQuery, limit: 50 });
                setServiceSearchResults(result.items.filter((apiService: any) => apiService.name?.trim()).map((apiService: any): Service => ({
                    id: apiService.id ? String(apiService.id) : `srv_${Math.random().toString(36).substr(2, 9)}`,
                    name: apiService.name,
                    category: apiService.category || '',
                    price: apiService.price || 0,
                    duration_minutes: apiService.duration_minutes || 0,
                    is_active: apiService.is_active,
                    service_type: apiService.service_type || 'single',
                    treatment_steps: apiService.treatment_steps || [],
                })));
            } catch (error) {
                console.error("Failed to fetch services:", error);
                setServiceSearchResults([]);
            } finally {
                setIsSearchingServices(false);
            }
        }, 300);

        return () => clearTimeout(handler);
    }, [serviceSearchQuery, isServiceSearchOpen]);

    React.useEffect(() => { setIsCreatingService(false); }, [serviceSearchQuery]);

    const handleCreateServiceInline = React.useCallback(async () => {
        const name = serviceSearchQuery.trim();
        if (!name || !canCreateService) return;
        setIsSavingService(true);
        try {
            await api.post(API_ROUTES.PURCHASES.SERVICES_UPSERT, {
                name,
                price: 0,
                currency: getClinicCurrency(),
                is_sales: true,
                is_active: true,
                duration_minutes: 60,
                category: '',
                description: '',
            }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
            const result = await getSalesServices({ search: name, limit: 50 });
            const newServices = result.items.filter((apiService: any) => apiService.name?.trim()).map((apiService: any): Service => ({
                id: String(apiService.id),
                name: apiService.name,
                category: apiService.category || '',
                price: apiService.price || 0,
                duration_minutes: apiService.duration_minutes || 0,
                is_active: apiService.is_active,
                service_type: apiService.service_type || 'single',
                treatment_steps: apiService.treatment_steps || [],
            }));
            setServiceSearchResults(newServices);
            const created = newServices.find((s: Service) => s.name.toLowerCase() === name.toLowerCase()) || newServices[0];
            if (created) {
                setAppointment(prev => {
                    const already = prev.services.some(s => s.id === created.id);
                    return already ? prev : { ...prev, services: [...prev.services, created] };
                });
                setServiceSearchOpen(false);
                setIsCreatingService(false);
            }
        } catch (error) {
            console.error('Failed to create service:', error);
        } finally {
            setIsSavingService(false);
        }
    }, [serviceSearchQuery, canCreateService]);

    const checkAvailability = React.useCallback(async (formData: typeof appointment) => {
        console.log(`Evaluating calendar availability check. calendar_settings.check_availability is: ${checkCalendarAvailability}`);
        if (!checkCalendarAvailability) {
            setAvailabilityStatus('available');
            return;
        }

        const { date, time, services, user, doctor, calendar, endTime, notes } = formData;
        if (!date || !time || (!user && !editingAppointment) || services.length === 0) {
            return;
        }

        if (editingAppointment && editingAppointment.date === date && editingAppointment.time === time) {
            setAvailabilityStatus('available');
            return;
        }

        setAvailabilityStatus('checking');
        setSuggestedTimes([]);

        const startDateTime = parse(`${date} ${time}`, 'yyyy-MM-dd HH:mm', new Date());

        let endDateTime: Date;
        if (endTime) {
            endDateTime = parse(`${date} ${endTime}`, 'yyyy-MM-dd HH:mm', new Date());
        } else {
            const doctorServices = doctor?.id ? doctorServiceMap.get(String(doctor.id)) : undefined;
            endDateTime = addMinutes(startDateTime, sumServicesDuration(services, doctorServices));
        }

        const attendeeEmails = [];
        if (user?.email) attendeeEmails.push(user.email);
        else if (editingAppointment?.patientEmail) attendeeEmails.push(editingAppointment.patientEmail);

        if (doctor?.email) attendeeEmails.push(doctor.email);
        else if (editingAppointment?.doctorEmail) attendeeEmails.push(editingAppointment.doctorEmail);

        const params: Record<string, string> = {
            startingDateAndTime: startDateTime.toISOString(),
            endingDateAndTime: endDateTime.toISOString(),
            mode: 'checkAvailability',
            doctorId: doctor?.id || editingAppointment?.doctorId || '',
            patientId: user?.id || editingAppointment?.patientId || '',
        };

        if (doctor?.email) params.doctorEmail = doctor.email;
        if (editingAppointment) {
            params.eventId = editingAppointment.id;
            // The appointment being edited must not count as its own conflict.
            params.appointment_id = String(editingAppointment.id);
        }
        if (attendeeEmails.length > 0) params.attendeesEmails = attendeeEmails.join(',');
        if (calendar?.id) params.calendar_source_ids = String(calendar.id);

        try {
            const data = await api.get(API_ROUTES.APPOINTMENTS_AVAILABILITY, params);
            let isAvailable = false;
            let suggestions = [];

            if (Array.isArray(data) && data.length > 0) {
                const result = data[0];
                isAvailable = result.isAvailable === true;
                if (result.suggestedTimes) {
                    suggestions = result.suggestedTimes.map((suggestion: any, suggestionIndex: number) => ({
                        id: `sugg-${suggestion.user_id}-${suggestion.fecha_cita}-${suggestion.hora_cita}-${suggestionIndex}`,
                        calendar: suggestion.calendar_name,
                        calendarId: String(suggestion.calendar_source_id),
                        date: suggestion.fecha_cita,
                        time: suggestion.hora_cita,
                        doctor: { id: suggestion.user_id, name: suggestion.user_name, email: suggestion.user_email || '' },
                    }));
                }
            }
            setAvailabilityStatus(isAvailable ? 'available' : 'unavailable');
            setSuggestedTimes(suggestions);
        } catch (error) {
            console.error("Failed to check availability:", error);
            setAvailabilityStatus('idle');
        }
    }, [editingAppointment, doctorServiceMap, checkCalendarAvailability]);

    React.useEffect(() => {
        if (appointment.date && appointment.time) {
            checkAvailability(appointment);
        }
    }, [appointment.date, appointment.time, appointment.endTime, appointment.services, appointment.user, appointment.doctor, appointment.calendar, checkAvailability]);

    const calculatedEndTime = React.useMemo(() => {
        const { date, time, doctor, services } = appointment;
        if (!date || !time) return null;

        try {
            const startDateTime = parse(`${date} ${time}`, 'yyyy-MM-dd HH:mm', new Date());
            if (!isValid(startDateTime)) return null;

            const doctorServices = doctor?.id ? doctorServiceMap.get(String(doctor.id)) : undefined;
            let totalDuration = sumServicesDuration(services, doctorServices);

            if (editingAppointment && totalDuration === 0) {
                const start = parseISO(editingAppointment.start.dateTime);
                const end = parseISO(editingAppointment.end.dateTime);
                if (isValid(start) && isValid(end)) {
                    totalDuration = (end.getTime() - start.getTime()) / (1000 * 60);
                } else {
                    totalDuration = 30;
                }
            }

            // New appointment with no service-derived duration → default to 30 min.
            if (!editingAppointment && totalDuration === 0) {
                totalDuration = 30;
            }

            return format(addMinutes(startDateTime, totalDuration), 'HH:mm');
        } catch {
            return null;
        }
    }, [appointment.date, appointment.time, appointment.doctor, appointment.services, doctorServiceMap, editingAppointment]);

    // Al crear, la hora de fin sale siempre de los servicios. Al editar se respeta
    // la guardada hasta que el usuario cambia los servicios; desde ese momento (y
    // mientras el diálogo siga abierto) la sigue igual que al crear.
    React.useEffect(() => {
        if (!calculatedEndTime) return;
        if (editingAppointment && !followServicesDurationRef.current) {
            if (getServicesSignature(appointment.services) === editServicesBaselineRef.current) return;
            followServicesDurationRef.current = true;
        }
        setAppointment(prev => (prev.endTime === calculatedEndTime ? prev : { ...prev, endTime: calculatedEndTime }));
    }, [calculatedEndTime, editingAppointment, appointment.services]);

    // Current appointment duration in minutes (derived from start/end). Allows 0
    // (end == start); a save-time validation blocks zero-length appointments.
    const derivedDurationMinutes = React.useMemo(() => {
        const { date, time, endTime } = appointment;
        if (!date || !time || !endTime) return '';
        try {
            const start = parse(`${date} ${time}`, 'yyyy-MM-dd HH:mm', new Date());
            const end = parse(`${date} ${endTime}`, 'yyyy-MM-dd HH:mm', new Date());
            if (!isValid(start) || !isValid(end) || end < start) return '';
            return String(differenceInMinutes(end, start));
        } catch {
            return '';
        }
    }, [appointment.date, appointment.time, appointment.endTime]);

    // Local state for the duration input so the user can type/clear it freely. It
    // syncs from the derived value whenever the field is not being edited.
    const [durationInput, setDurationInput] = React.useState('');
    const durationFocusedRef = React.useRef(false);
    React.useEffect(() => {
        if (!durationFocusedRef.current) setDurationInput(derivedDurationMinutes);
    }, [derivedDurationMinutes]);

    // When the user types a duration in minutes, recompute the end time from the
    // start time + duration. Empty/0 -> end equals start.
    const handleDurationMinutesChange = (raw: string) => {
        setHasBeenEdited(true);
        setDurationInput(raw);
        if (!appointment.date || !appointment.time) return;
        const start = parse(`${appointment.date} ${appointment.time}`, 'yyyy-MM-dd HH:mm', new Date());
        if (!isValid(start)) return;
        const minutes = raw.trim() === '' ? 0 : parseInt(raw, 10);
        if (Number.isNaN(minutes) || minutes < 0) return;
        setAppointment(prev => ({ ...prev, endTime: format(addMinutes(start, minutes), 'HH:mm') }));
    };

    const handleDurationBlur = () => {
        durationFocusedRef.current = false;
        setDurationInput(derivedDurationMinutes || '0');
    };


    /**
     * Carga en la cita los servicios de la orden elegida. Se resuelven contra el
     * catálogo acá, ya montado el diálogo, en vez de precargarlos por
     * `initialData`: por ahí llegaban tarde y la cita quedaba sin servicios.
     */
    const handleStudyOrderServices = React.useCallback(async (serviceIds: string[]) => {
        if (serviceIds.length === 0) return;
        const resolved = await fetchServicesByIds(serviceIds).catch(() => [] as Service[]);
        if (resolved.length > 0) {
            setAppointment((prev) => {
                // Se agregan sin pisar lo que el operario haya puesto a mano.
                const existing = new Set(prev.services.map((s) => String(s.id)));
                const added = resolved.filter((s) => !existing.has(String(s.id)));
                return added.length > 0 ? { ...prev, services: [...prev.services, ...added] } : prev;
            });
        }
    }, []);

    // Flujo de guardado. Se envuelve más abajo con `useAsyncAction`: el botón
    // "Guardar" queda bloqueado (ref síncrona) mientras corre, así un doble clic
    // no crea dos citas.
    const runSaveFlow = async () => {
        const isEditing = !!editingAppointment;
        if (isEditing) {
            const hasChanges = appointment.date !== editingAppointment?.date || appointment.time !== editingAppointment?.time;
            // Only block when the availability check explicitly returned 'unavailable'.
            // 'idle' (never ran) and 'checking' (in progress) should NOT block — the
            // backend re-validates on save and reports a real conflict if any.
            if (hasChanges && availabilityStatus === 'unavailable') {
                toast({ variant: "destructive", title: tToasts('slotUnavailableTitle'), description: tToasts('slotUnavailableDescription') });
                return;
            }
        }

        const { user, doctor, services, calendar, date, time, notes } = appointment;

        let newErrors: string[] = [];
        if (!date) newErrors.push('date');
        if (!time) newErrors.push('time');
        if (!calendar) newErrors.push('calendar');

        // A patient is always required, EXCEPT for appointments imported from Google
        // Calendar: those arrive with no patient assigned and must stay editable
        // (the same rule the inline card applies).
        if (!user?.id && !isImportedFromGoogle) newErrors.push('user');

        // El summary de una cita importada no se autogenera: si queda vacío la cita
        // se quedaría sin título.
        if (isImportedFromGoogle && !appointment.summary.trim()) newErrors.push('summary');

        if (newErrors.length > 0) {
            setErrors(newErrors);
            const onlyPatientMissing = newErrors.length === 1 && newErrors[0] === 'user';
            toast({
                variant: "destructive",
                title: tToasts('missingInfoTitle'),
                description: onlyPatientMissing ? tToasts('patientRequired') : tToasts('fillRequired'),
            });
            return;
        }

        // If there's a pending session, reopen the session dialog instead of saving
        if (hasPendingSession) {
            setIsSessionDialogOpen(true);
            return;
        }

        setErrors([]);

        // Block save when the chosen date/time falls outside the calendar's working
        // hours (only when "block out-of-office hours" is enabled on the calendar).
        if (isDateTimeBlocked) {
            const start = parse(`${date} ${time}`, 'yyyy-MM-dd HH:mm', new Date());
            if (isValid(start) && isDateTimeBlocked(start, calendar?.id ? String(calendar.id) : undefined)) {
                toast({ variant: "destructive", title: tToasts('slotBlockedTitle'), description: tToasts('slotBlockedDescription') });
                return;
            }
        }

        // When creating (not editing/rescheduling), warn if the patient already has
        // upcoming appointments booked, and let the user confirm before saving.
        if (!isEditing) {
            if (skipFutureCheckRef.current) {
                skipFutureCheckRef.current = false;
            } else if (user?.id) {
                const future = await fetchFuturePatientAppointments(String(user.id), calendars);
                if (future.length > 0) {
                    setFutureConfirm({ appointments: future, patientName: user.name });
                    return;
                }
            }
        }

        const startDateTime = parse(`${date} ${time}`, 'yyyy-MM-dd HH:mm', new Date());
        let endDateTime: Date;

        if (appointment.endTime) {
            endDateTime = parse(`${date} ${appointment.endTime}`, 'yyyy-MM-dd HH:mm', new Date());
            if (endDateTime <= startDateTime) {
                toast({ variant: "destructive", title: tToasts('error'), description: tToasts('endTimeInvalid') });
                return;
            }
        } else {
            const docServices = doctor?.id ? doctorServiceMap.get(String(doctor.id)) : undefined;
            let totalDuration = sumServicesDuration(services, docServices);
            if (isEditing && totalDuration === 0) totalDuration = 30;
            endDateTime = addMinutes(startDateTime, totalDuration);
        }

        const payload: any = {
            start: toLocalISOString(startDateTime),
            end: toLocalISOString(endDateTime),
            mode: isEditing ? 'update' : 'create',
        };

        if (isEditing) {
            payload.appointment_id = editingAppointment!.id;
            payload.google_event_id = editingAppointment!.googleEventId;
            if (originalCalendarId) payload.old_calendar_source_id = originalCalendarId;
            payload.doctor_id = doctor?.id || editingAppointment!.doctorId;
            payload.doctor_name = doctor?.name || editingAppointment!.doctorName;
            payload.doctor_email = doctor?.email || editingAppointment!.doctorEmail;
            // Una cita importada puede guardarse sin paciente: en ese caso no se manda
            // el 'N/A' que el mapeo dejó en patientName.
            const hasPatient = !!(user?.id || editingAppointment!.patientId);
            payload.patient_id = user?.id || editingAppointment!.patientId || '';
            payload.patient_name = hasPatient ? (user?.name || editingAppointment!.patientName) : '';
            payload.patient_email = hasPatient ? (user?.email || editingAppointment!.patientEmail) : '';
            payload.patient_phone = hasPatient ? (user?.phone_number || editingAppointment!.patientPhone) : '';
            const patientNameBase = user?.name || editingAppointment!.patientName;
            // En las citas importadas de Google el summary es el título del evento y lo
            // maneja el usuario: se guarda literal, sin regenerarlo desde los servicios.
            payload.summary = isImportedFromGoogle
                ? appointment.summary.trim()
                : (services.length > 0 ? `${patientNameBase} - ${services.map(s => s.name).join(', ')}` : editingAppointment!.summary);
            payload.service_ids = services.filter(s => s.id).map(s => s.id);
            payload.service_names = services.map(s => s.name).join(', ');
            payload.notes = notes || editingAppointment!.notes || '';
            payload.calendar_source_id = calendar?.id ? String(calendar.id) : originalCalendarId;
            payload.quote_id = appointment.quote?.id || editingAppointment?.quote_id || null;
            // Este formulario no tiene selector de color, así que guardar desde acá no
            // puede significar "sacale el color": se reenvía el que la cita ya tenía.
            payload.color = getOwnAppointmentColor(editingAppointment);
        } else {
            payload.doctor_id = doctor?.id || '';
            payload.doctor_name = doctor?.name || '';
            payload.doctor_email = doctor?.email || '';
            payload.patient_id = user?.id || '';
            payload.patient_name = user?.name || '';
            payload.patient_email = user?.email || '';
            payload.patient_phone = user?.phone_number || '';
            payload.summary = user ? `${user.name} - ${services.map(s => s.name).join(', ')}` : services.map(s => s.name).join(', ');
            payload.service_ids = services.filter(s => s.id).map(s => s.id);
            payload.service_names = services.map(s => s.name).join(', ');
            payload.notes = notes || '';
            payload.calendar_source_id = calendar?.id ? String(calendar.id) : '';
            payload.quote_id = appointment.quote?.id || null;
        }
        // Sin el dato (cita de un listado que no lo trae) no se manda: el backend conserva el valor.
        if (appointment.isWalkIn !== undefined) payload.is_walk_in = appointment.isWalkIn;

        // NEW FLOW: If creating with session, save payload and open session dialog WITHOUT creating appointment yet
        if (!isEditing && createSessionOnSave) {
            setPendingAppointmentPayload(payload);
            setHasPendingSession(true);
            setIsSessionDialogOpen(true);
            return; // ← IMPORTANT: Return without creating the appointment yet
        }

        // Reschedule flow: cancel original + create new in a single backend transaction.
        if (isReschedule && editingAppointment) {
            const newId = await reschedule(editingAppointment, {
                patient_id: payload.patient_id,
                patient_name: payload.patient_name,
                patient_email: payload.patient_email,
                patient_phone: payload.patient_phone,
                doctor_id: payload.doctor_id,
                doctor_name: payload.doctor_name,
                doctor_email: payload.doctor_email,
                calendar_source_id: payload.calendar_source_id,
                summary: payload.summary,
                notes: payload.notes,
                service_ids: payload.service_ids,
                service_names: payload.service_names,
                start: payload.start,
                end: payload.end,
            });
            if (newId) {
                onOpenChange(false);
                if (onSaveSuccess) onSaveSuccess({ id: newId, appointment_id: newId }, startDateTime);
            }
            return;
        }

        // Original flow: Create appointment immediately (no session)
        try {
            const responseData = await api.post(API_ROUTES.APPOINTMENTS_UPSERT, payload, undefined, undefined, {
                timeoutMs: REQUEST_TIMEOUT_MS.mutation,
            });
            const result = Array.isArray(responseData) ? responseData[0] : responseData;

            // Since api.ts already throws for non-2xx codes, a successful return is a success
            // unless it explicitly contains an error field.
            const isSuccess = !result.error && (result.code === 200 || result.status === 'success' || result.message || result.id || result.appointment_id || result.appointmentId);

            if (isSuccess) {
                toast({ title: isEditing ? tToasts('appointmentUpdated') : tToasts('appointmentCreated') });
                // Editar una cita que pertenece a una orden queda anotado en el
                // historial de esa orden, y el derivador se entera. Sólo al
                // editar: el alta la ata el llamador, con su propio evento.
                if (isEditing && editingAppointment?.id) {
                    void logStudyOrderAppointmentUpdated(String(editingAppointment.id));
                }

                // El técnico va en un paso aparte, como la orden: fire-and-forget,
                // porque la cita ya quedó guardada y esto se puede rehacer desde
                // el panel de tareas si falla.
                const savedId = editingAppointment?.id
                    ?? result.data?.id ?? result.data?.appointment_id ?? result.id ?? result.appointment_id ?? result.appointmentId;
                // `undefined` = el picker todavía no resolvió, o nadie tocó el
                // campo: no se manda nada, para no desasignar por guardar rápido.
                if (canAssignTechnician && savedId && technicianId !== undefined) {
                    void assignAppointmentTechnician(String(savedId), technicianId)
                        .catch((error) => console.warn('[technicians] No se pudo asignar el técnico', error));
                }
                if (!isEditing && currentUser?.id) {
                    const newId = result.data?.id ?? result.data?.appointment_id ?? result.id ?? result.appointment_id ?? result.appointmentId;
                    if (newId) markLocallyCreated(String(currentUser.id), String(newId));
                }
                // For new appointments with a workflow service: open review dialog before closing
                if (!isEditing) {
                    const workflowService = appointment.services.find(s => s.service_type === 'workflow');
                    const patientId = appointment.user?.id || '';
                    if (workflowService && patientId && workflowSteps.length > 0) {
                        const appointmentDate = appointment.date || new Date().toISOString().split('T')[0];
                        let cumDays = 0;
                        const builtSequence: TreatmentSequence = {
                            id: '',
                            patient_id: patientId,
                            service_id: workflowService.id,
                            service_name: workflowService.name,
                            service_color: workflowService.color ?? null,
                            status: 'active',
                            started_at: appointmentDate,
                            doctor_id: appointment.doctor?.id || '',
                            doctor_name: appointment.doctor?.name || '',
                            doctor_email: appointment.doctor?.email || '',
                            google_calendar_id: appointment.calendar?.google_calendar_id ?? appointment.calendar?.id ?? null,
                            started_by: appointment.doctor?.id || '',
                            steps: workflowSteps.map((step, idx) => {
                                const offsetDays = Math.round((step.offset_min_days + step.offset_max_days) / 2);
                                cumDays += offsetDays;
                                const d = new Date(appointmentDate);
                                d.setDate(d.getDate() + cumDays);
                                return {
                                    id: `step_${Date.now()}_${idx}`,
                                    step_number: step.position,
                                    step_name: step.step_name,
                                    scheduled_date: d.toISOString().split('T')[0],
                                    status: (idx === 0 ? 'scheduled' : 'pending') as TreatmentSequenceStepStatus,
                                    notes: step.notes,
                                    duration_minutes: step.duration_minutes ?? 60,
                                };
                            }),
                        };
                        const apptId: string | undefined =
                            result?.data?.id?.toString() ||
                            result?.appointment_id?.toString() ||
                            result?.appointmentId?.toString() ||
                            result?.id?.toString() ||
                            undefined;
                        setFirstAppointmentId(apptId);
                        setPendingSequence(builtSequence);
                        pendingWorkflowCallbackInvokedRef.current = false;
                        setPendingWorkflowSaveResult({ result, startDateTime });
                        setIsPlanReviewOpen(true);
                        onOpenChange(false);
                        return;
                    }
                }
                onOpenChange(false);
                if (onSaveSuccess) onSaveSuccess(result, startDateTime);
            } else {
                const errorMessage = result?.error?.description || result?.error?.message || result?.message || tToasts('unexpectedError');
                if (errorMessage.includes("No existe disponibilidad")) {
                    toast({ variant: "destructive", title: tToasts('slotUnavailableTitle'), description: tToasts('slotNoLongerAvailable') });
                    checkAvailability(appointment);
                } else {
                    toast({ variant: "destructive", title: tToasts('error'), description: errorMessage });
                }
            }
        } catch (error) {
            // Tras un timeout la cita puede haberse creado o actualizado igual: se
            // refresca la agenda y el mensaje estándar lo advierte antes de reintentar.
            if (isTimeoutError(error)) onRequestRefresh?.();
            toast({ variant: "destructive", title: tToasts('error'), description: describeError(error, tToasts('unexpectedError')) });
        }
    };

    // Bloqueo síncrono del guardado: `run` ignora llamadas que lleguen mientras
    // hay una en vuelo (doble clic, Enter + clic) y expone `isPending` para el
    // botón. El propio flujo ya muestra sus toasts, así que no se duplica el error.
    const saveAppointment = useAsyncAction<[], void>(runSaveFlow, { showErrorToast: false });
    const isSavingAppointment = saveAppointment.isPending;
    const handleSave = saveAppointment.run;

    const loadLinkedSession = React.useCallback(async (appt: Appointment) => {
        const patientId = appt.patientId;
        if (!patientId || !appt.id) return;
        setIsLoadingLinkedSession(true);
        try {
            const data = await api.get(API_ROUTES.CLINIC_HISTORY.PATIENT_SESSIONS, { user_id: patientId });
            const sessions: any[] = Array.isArray(data) ? data : (data.patient_sessions || data.data || []);
            const match = sessions.find((s: any) => s?.appointment_id?.toString() === appt.id);
            if (match) {
                setLinkedSession({
                    sesion_id: Number(match.sesion_id),
                    tipo_sesion: match.tipo_sesion,
                    fecha_sesion: match.fecha_sesion || '',
                    diagnostico: match.diagnostico || null,
                    procedimiento_realizado: match.procedimiento_realizado || '',
                    plan_proxima_cita: match.plan_proxima_cita,
                    fecha_proxima_cita: match.fecha_proxima_cita,
                    doctor_id: match.doctor_id || null,
                    doctor_name: match.doctor_name || match.nombre_doctor,
                    nombre_doctor: match.nombre_doctor || match.doctor_name,
                    estado_odontograma: match.estado_odontograma,
                    tratamientos: match.tratamientos || [],
                    archivos_adjuntos: match.archivos_adjuntos || [],
                    quote_id: match.quote_id?.toString(),
                    quote_doc_no: match.quote_doc_no,
                    appointment_id: match.appointment_id?.toString(),
                });
            } else {
                setLinkedSession(null);
            }
        } catch {
            setLinkedSession(null);
        } finally {
            setIsLoadingLinkedSession(false);
        }
    }, []);

    const handleSaveSession = async (sessionData: ClinicSessionFormData) => {
        // NEW FLOW: If there's pending appointment payload, create both appointment and session together
        if (pendingAppointmentPayload) {
            const patientId = pendingAppointmentPayload.patient_id;
            if (!patientId) {
                toast({ variant: 'destructive', title: tToasts('error'), description: tToasts('patientIdRequired') });
                return;
            }

            let appointmentCreated = false;
            try {
                // 1. Create the appointment first
                const appointmentResponse = await api.post(API_ROUTES.APPOINTMENTS_UPSERT, pendingAppointmentPayload, undefined, undefined, {
                    timeoutMs: REQUEST_TIMEOUT_MS.mutation,
                });
                appointmentCreated = true;
                console.log('[handleSaveSession] Raw appointment response:', JSON.stringify(appointmentResponse));

                // Extract appointment ID from response: { code, message, data: { id } }
                const appointmentResult = Array.isArray(appointmentResponse) ? appointmentResponse[0] : appointmentResponse;
                const responseData = appointmentResult?.data;
                const appointmentId: string | undefined =
                    (responseData?.id != null ? String(responseData.id) : undefined) ||
                    (responseData?.appointment_id != null ? String(responseData.appointment_id) : undefined) ||
                    (appointmentResult?.id != null ? String(appointmentResult.id) : undefined) ||
                    (appointmentResult?.appointment_id != null ? String(appointmentResult.appointment_id) : undefined) ||
                    undefined;
                console.log('[handleSaveSession] Extracted appointmentId:', appointmentId);

                if (appointmentId && currentUser?.id) {
                    markLocallyCreated(String(currentUser.id), appointmentId);
                }

                if (!appointmentId) {
                    console.error('[handleSaveSession] Could not extract appointment ID. Response keys:', Object.keys(appointmentResult || {}), 'Data keys:', Object.keys(responseData || {}));
                    toast({ variant: 'destructive', title: tToasts('error'), description: tToasts('createdWithoutSessionId') });
                    const startDateTime = parseISO(pendingAppointmentPayload.start);
                    // La cita ya existe: se cierra el flujo para que el usuario no
                    // reintente y cree otra (sin id no se puede adjuntar la sesión).
                    setPendingAppointmentPayload(null);
                    setHasPendingSession(false);
                    setIsSessionDialogOpen(false);
                    if (onSaveSuccess) onSaveSuccess(appointmentResult || {}, startDateTime);
                    return;
                }

                // La cita ya quedó creada. Se suelta el payload pendiente para que,
                // si el paso siguiente (la sesión) falla, el reintento no vuelva a
                // crear otra cita: el flujo de "sesión suelta" reutiliza el id que
                // se guarda acá (en la forma que ese flujo sabe leer).
                setPendingAppointmentPayload(null);
                setPendingSaveResult({
                    result: {
                        ...(appointmentResult && typeof appointmentResult === 'object' ? appointmentResult : {}),
                        id: appointmentResult?.id ?? appointmentId,
                        appointment_id: appointmentResult?.appointment_id ?? appointmentId,
                    },
                    startDateTime: parseISO(pendingAppointmentPayload.start),
                });

                // 2. Create the session with the appointment_id
                const sessionFormData = new FormData();
                sessionFormData.append('paciente_id', patientId);
                if (sessionData.doctor_id) sessionFormData.append('doctor_id', String(sessionData.doctor_id));
                if (sessionData.doctor_name) sessionFormData.append('doctor_name', String(sessionData.doctor_name));
                if (sessionData.fecha_sesion) sessionFormData.append('fecha_sesion', String(sessionData.fecha_sesion));
                if (sessionData.procedimiento_realizado) sessionFormData.append('procedimiento_realizado', String(sessionData.procedimiento_realizado));
                sessionFormData.append('plan_proxima_cita', sessionData.plan_proxima_cita || '');
                sessionFormData.append('fecha_proxima_cita', sessionData.fecha_proxima_cita || '');
                sessionFormData.append('appointment_id', String(appointmentId));
                if (pendingAppointmentPayload.quote_id) sessionFormData.append('quote_id', String(pendingAppointmentPayload.quote_id));
                if (sessionData.tratamientos && sessionData.tratamientos.length > 0) {
                    sessionFormData.append('tratamientos', JSON.stringify(sessionData.tratamientos));
                }
                if (sessionData.archivos_adjuntos && sessionData.archivos_adjuntos.length > 0) {
                    (sessionData.archivos_adjuntos as File[]).forEach(file => sessionFormData.append('newly_added_files', file));
                }

                await api.post(API_ROUTES.CLINIC_HISTORY.SESSIONS_UPSERT, sessionFormData, undefined, undefined, {
                    timeoutMs: REQUEST_TIMEOUT_MS.longRunning,
                });

                toast({
                    title: tToasts('sessionCreated'),
                    description: tToasts('sessionCreatedDesc'),
                });

                // Calculate start datetime from payload for callback
                const startDateTime = parseISO(pendingAppointmentPayload.start);

                setIsSessionDialogOpen(false);
                setPendingAppointmentPayload(null);
                setHasPendingSession(false);
                onOpenChange(false);
                if (onSaveSuccess) onSaveSuccess(appointmentResult, startDateTime);
            } catch (error: any) {
                console.error('[handleSaveSession] Error creating appointment/session:', error);
                if (isTimeoutError(error)) onRequestRefresh?.();
                const errorMessage = isTimeoutError(error)
                    ? tCommon('timeoutError')
                    : (error?.message || error?.data?.error || '');
                toast({
                    variant: 'destructive',
                    title: appointmentCreated ? tToasts('sessionFailedAppointmentCreated') : tToasts('errorCreatingSession'),
                    description: errorMessage || (appointmentCreated
                        ? tToasts('sessionFailedAppointmentCreatedDesc')
                        : tToasts('errorCreatingSessionDesc')),
                });
                throw error; // Re-throw so the session dialog knows it failed
            }
            return;
        }

        // ORIGINAL FLOW: Session only (editing or creating for existing appointment)
        const patientId = appointment.user?.id || editingAppointment?.patientId || pendingSaveResult?.result?.patient_id;
        if (!patientId) {
            toast({ variant: 'destructive', title: tToasts('error'), description: tToasts('patientIdRequired') });
            return;
        }

        const appointmentId = pendingSaveResult?.result?.appointment_id
            || pendingSaveResult?.result?.id
            || editingAppointment?.id;
        const quoteId = appointment.quote?.id || editingAppointment?.quote_id;

        const { archivos_adjuntos: sessionFiles, deletedAttachmentIds, tratamientos, appointment_id: _appointmentId, quote_id: _quoteId, ...scalarSessionData } = sessionData as any;
        const payload = new FormData();
        Object.entries(scalarSessionData).forEach(([k, v]) => {
            if (v !== undefined && v !== null) payload.append(k, String(v));
        });
        payload.append('paciente_id', patientId);
        if (appointmentId) payload.append('appointment_id', String(appointmentId));
        if (quoteId) payload.append('quote_id', String(quoteId));
        if (tratamientos && tratamientos.length > 0) {
            payload.append('tratamientos', JSON.stringify(tratamientos));
        }
        if (sessionFiles && sessionFiles.length > 0) {
            (sessionFiles as File[]).forEach(file => payload.append('newly_added_files', file));
        }

        try {
            const isEditing = !!sessionData.sesion_id;
            await api.post(API_ROUTES.CLINIC_HISTORY.SESSIONS_UPSERT, payload, undefined, undefined, {
                timeoutMs: REQUEST_TIMEOUT_MS.longRunning,
            });
            toast({
                title: isEditing ? tToasts('sessionUpdated') : tToasts('sessionCreated'),
                ...(isEditing ? {} : { description: tToasts('sessionCreatedDesc') }),
            });
            setIsSessionDialogOpen(false);
            setHasPendingSession(false);
            if (pendingSaveResult) {
                onOpenChange(false);
                if (onSaveSuccess) onSaveSuccess(pendingSaveResult.result, pendingSaveResult.startDateTime);
                setPendingSaveResult(null);
            } else {
                // Refresh linked session display
                if (editingAppointment) loadLinkedSession(editingAppointment);
            }
        } catch (error: any) {
            console.error('[handleSaveSession] Error:', error);
            if (isTimeoutError(error)) onRequestRefresh?.();
            const errorMessage = describeError(error, tToasts('errorCreatingSessionDesc'));
            toast({
                variant: 'destructive',
                title: tToasts('errorCreatingSession'),
                description: errorMessage
            });
        }
    };

    const filteredDoctors = React.useMemo(() => {
        console.log(`Evaluating doctor filtering. calendar_settings.filter_doctors_by_service is: ${checkDoctorAvailability}`);
        if (!checkDoctorAvailability) {
            return allDoctors;
        }
        if (appointment.services.length === 0) return allDoctors;
        const selectedServiceIds = new Set(appointment.services.map(s => s.id));
        return allDoctors.filter(doctor => {
            const docServices = doctorServiceMap.get(String(doctor.id));
            return docServices && Array.from(selectedServiceIds).some(sid => docServices.some(ds => String(ds.id) === String(sid)));
        });
    }, [allDoctors, appointment.services, doctorServiceMap, checkDoctorAvailability]);

    // When a doctor is selected and we know their calendar access, limit the calendar
    // picker to those calendars (plus the doctor's own calendar). Otherwise show all.
    const availableCalendars = React.useMemo(() => {
        const doctorId = appointment.doctor?.id ? String(appointment.doctor.id) : null;
        if (!doctorId) return calendars;
        const granted = doctorCalendarMap.get(doctorId);
        if (!granted || granted.length === 0) {
            // No explicit access map for this doctor: fall back to all calendars.
            if (doctorCalendarMap.size === 0) return calendars;
        }
        const allowedIds = new Set((granted ?? []).map(c => String(c.id)));
        const ownCalendarId = appointment.doctor?.calendar_source_id;
        if (ownCalendarId) allowedIds.add(String(ownCalendarId));
        if (allowedIds.size === 0) return calendars;
        return calendars.filter(c => allowedIds.has(String(c.id)));
    }, [appointment.doctor, doctorCalendarMap, calendars]);

    return (
        <>
            <Dialog
                open={open}
                onOpenChange={(next) => {
                    // No cerrar con una petición en vuelo: reabrir y reenviar
                    // crearía una segunda cita.
                    if (!next && isSavingAppointment) return;
                    onOpenChange(next);
                }}
            >
                <DialogContent maxWidth="4xl" confirmOnClose isDirty={hasBeenEdited}>
                    <DialogHeader>
                        <DialogTitle>
                            {isReschedule ? tReschedule('dialogTitle')
                                : editingAppointment ? tColumns('edit')
                                : t('createDialog.title')}
                        </DialogTitle>
                        <DialogDescription>
                            {isReschedule ? tReschedule('dialogSubtitle') : t('createDialog.description')}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogBody>
                        {isImportedFromGoogle && (
                            <div className="mx-6 mt-4 space-y-2 rounded-lg border border-[#4285F4]/30 bg-[#4285F4]/5 p-3">
                                <div className="flex items-center gap-1.5 text-xs font-medium text-[#4285F4]">
                                    <CalendarDays className="h-3.5 w-3.5" />
                                    {t('importedFromGoogle')}
                                </div>
                                <Label
                                    htmlFor="summary"
                                    className={errors.includes('summary') ? 'text-destructive' : undefined}
                                >
                                    {t('createDialog.summary')}
                                </Label>
                                <Input
                                    id="summary"
                                    value={appointment.summary}
                                    onChange={(e) => {
                                        setHasBeenEdited(true);
                                        setAppointment(prev => ({ ...prev, summary: e.target.value }));
                                        setErrors(prev => prev.filter(err => err !== 'summary'));
                                    }}
                                    className={errors.includes('summary') ? 'border-destructive' : undefined}
                                />
                            </div>
                        )}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 px-6 py-4">
                            <div className="space-y-4">
                                <div className="space-y-2" data-help-id="appointments.field.patient">
                                    <Label className={errors.includes('user') ? "text-destructive" : ""}>{t('createDialog.userName')}</Label>
                                    <UserSelector
                                        filterType="PACIENTE"
                                        isSales={true}
                                        value={appointment.user?.id}
                                        selectedUserName={appointment.user?.name}
                                        onValueChange={(_, user) => {
                                            if (user) applyPatient(user);
                                        }}
                                        onRequestCreate={canCreatePatient
                                            ? (name) => setCreatePatient({ open: true, initialName: name })
                                            : undefined}
                                        disabled={readOnlyFields?.user || isLoadingQuotes || isStudyOrderLocked}
                                        triggerText={t('createDialog.selectUser')}
                                        placeholder={t('createDialog.searchUserPlaceholder')}
                                        className={errors.includes('user') ? 'border-destructive text-destructive' : undefined}
                                    />
                                    {appointment.user && (
                                        <div className="space-y-2">
                                            {patientDebt.length > 0 && (
                                                <Alert variant="destructive" className="border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200 [&>svg]:text-amber-600 dark:[&>svg]:text-amber-400">
                                                    <AlertTriangle className="h-4 w-4" />
                                                    <AlertTitle>{tAccount('debtAlertTitle')}</AlertTitle>
                                                    <AlertDescription className="font-semibold">
                                                        {patientDebt.map((d) => `${d.currency} ${d.amount.toLocaleString('es-UY', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`).join(' · ')}
                                                    </AlertDescription>
                                                </Alert>
                                            )}
                                            <div className="flex flex-wrap gap-2">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    className="flex-1 gap-1.5"
                                                    onClick={() => appointment.user && openPatientView({ userId: appointment.user.id, userName: appointment.user.name, userEmail: appointment.user.email || undefined, userPhone: appointment.user.phone_number || undefined })}
                                                >
                                                    <UserRound className="h-3.5 w-3.5" />
                                                    {tPanelAccount('openPatient')}
                                                </Button>
                                                {canViewStatement && (
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        className="flex-1 gap-1.5"
                                                        onClick={() => appointment.user && openAccountStatement(appointment.user.id, appointment.user.name)}
                                                    >
                                                        <FileText className="h-3.5 w-3.5" />
                                                        {tAccount('viewStatement')}
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Quote Selection — hidden when creating a lean brand-new appointment,
                                    but kept when editing or when a quote is preloaded (e.g. "schedule next"). */}
                                {(editingAppointment || appointment.quote || readOnlyFields?.quote) && (
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label className="flex items-center gap-1">
                                            <Link2 className="h-3.5 w-3.5" />
                                            {t('createDialog.quote')}
                                        </Label>
                                        {appointment.user && !readOnlyFields?.quote && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="h-6 px-2 text-xs"
                                                onClick={() => setIsQuickQuoteOpen(true)}
                                            >
                                                <FilePlus className="h-3 w-3 mr-1" />
                                                {t('createDialog.newQuote')}
                                            </Button>
                                        )}
                                    </div>
                                    <Popover open={isQuoteSearchOpen} onOpenChange={setQuoteSearchOpen}>
                                        <PopoverTrigger asChild>
                                            <Button
                                                variant="outline"
                                                className="w-full justify-start"
                                                disabled={readOnlyFields?.quote || !appointment.user || isLoadingQuotes}
                                            >
                                                {isLoadingQuotes ? (
                                                    t('createDialog.loadingQuotes')
                                                ) : appointment.quote ? (
                                                    <span className="flex items-center gap-2">
                                                        <span className="font-medium">{appointment.quote.doc_no}</span>
                                                        <span className="text-muted-foreground">
                                                            {appointment.quote.createdAt ? formatDisplayDate(appointment.quote.createdAt) : ''}
                                                        </span>
                                                        <span className="text-muted-foreground">
                                                            ({new Intl.NumberFormat('en-US', { style: 'currency', currency: appointment.quote.currency || getClinicCurrency() }).format(appointment.quote.total)})
                                                        </span>
                                                    </span>
                                                ) : (
                                                    t('createDialog.selectQuote')
                                                )}
                                                <ChevronsUpDown className="ml-auto h-4 w-4 shrink-0 opacity-50" />
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                                            <Command>
                                                <CommandInput placeholder={t('createDialog.searchQuotePlaceholder')} />
                                                <CommandList>
                                                    <CommandEmpty>{t('createDialog.noQuotes')}</CommandEmpty>
                                                    <CommandGroup>
                                                        <CommandItem
                                                            onSelect={() => {
                                                                setAppointment(prev => ({ ...prev, quote: null, services: [] }));
                                                                setQuoteSearchOpen(false);
                                                            }}
                                                        >
                                                            <Check className={cn("mr-2 h-4 w-4", !appointment.quote ? "opacity-100" : "opacity-0")} />
                                                            {t('createDialog.noQuote')}
                                                        </CommandItem>
                                                        {userQuotes.map(quote => (
                                                            <CommandItem
                                                                key={quote.id}
                                                                value={`${quote.doc_no} ${quote.createdAt ? formatDisplayDate(quote.createdAt) : ''}`}
                                                                onSelect={async () => {
                                                                    setQuoteSearchOpen(false);
                                                                    setAppointment(prev => ({ ...prev, quote }));

                                                                    // Load services from the quote items
                                                                    setIsLoadingQuoteServices(true);
                                                                    try {
                                                                        const quoteServices = await getServicesByQuoteId(quote.id);
                                                                        setAppointment(prev => ({
                                                                            ...prev,
                                                                            services: quoteServices
                                                                        }));
                                                                    } catch (error) {
                                                                        console.error('Failed to load services from quote:', error);
                                                                        toast({ variant: "destructive", title: tToasts('error'), description: tToasts('loadQuoteServicesError') });
                                                                    } finally {
                                                                        setIsLoadingQuoteServices(false);
                                                                    }
                                                                }}
                                                            >
                                                                <Check className={cn("mr-2 h-4 w-4", appointment.quote?.id === quote.id ? "opacity-100" : "opacity-0")} />
                                                                <div className="flex flex-col">
                                                                    <span className="font-medium">{quote.doc_no}</span>
                                                                    <span className="text-xs text-muted-foreground">
                                                                        {quote.createdAt ? formatDisplayDate(quote.createdAt) : ''} • {new Intl.NumberFormat('en-US', { style: 'currency', currency: quote.currency || getClinicCurrency() }).format(quote.total)} • {tQuotes(`quoteDialog.${quote.status?.toLowerCase()}`)}
                                                                    </span>
                                                                </div>
                                                            </CommandItem>
                                                        ))}
                                                    </CommandGroup>
                                                </CommandList>
                                            </Command>
                                        </PopoverContent>
                                    </Popover>
                                    {!appointment.user && (
                                        <p className="text-xs text-muted-foreground">{t('createDialog.selectUserFirst')}</p>
                                    )}
                                </div>
                                )}

                                {canAssignTechnician && (
                                    <TechnicianPicker
                                        // Al editar, el picker consulta y muestra
                                        // el técnico que la cita ya tiene.
                                        appointmentId={editingAppointment?.id ? String(editingAppointment.id) : null}
                                        value={technicianId}
                                        onChange={setTechnicianId}
                                        disabled={readOnlyFields?.services}
                                    />
                                )}

                                {/* Orden de estudio: al elegirla se cargan sus estudios en la cita. */}
                                <StudyOrderPicker
                                    appointmentId={editingAppointment?.id ?? null}
                                    patientId={appointment.user?.id ?? null}
                                    value={studyOrderId}
                                    onChange={setStudyOrderId}
                                    // Sólo en altas: editando, los servicios de la cita ya están guardados.
                                    onServicesResolved={editingAppointment ? undefined : (ids) => void handleStudyOrderServices(ids)}
                                    disabled={isStudyOrderLocked || readOnlyFields?.services}
                                />

                                <div className="space-y-2" data-help-id="appointments.field.services">
                                    <Label>{t('createDialog.serviceName')}</Label>
                                    <Popover open={isServiceSearchOpen} onOpenChange={(o) => { if (!o) { setIsCreatingService(false); setServiceSearchQuery(''); } setServiceSearchOpen(o); }}>
                                        <PopoverTrigger asChild>
                                            <Button variant="outline" className="w-full justify-start" disabled={readOnlyFields?.services || isLoadingQuoteServices}>
                                                {isLoadingQuoteServices ? (
                                                    <>
                                                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                                        {t('createDialog.loadingServices')}
                                                    </>
                                                ) : appointment.services.length > 0 ? (
                                                    t('createDialog.servicesSelected', { count: appointment.services.length })
                                                ) : (
                                                    t('createDialog.selectServices')
                                                )}
                                                {!isLoadingQuoteServices && <ChevronsUpDown className="ml-auto h-4 w-4 shrink-0 opacity-50" />}
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                                            <Command shouldFilter={false}>
                                                <CommandInput placeholder={t('createDialog.searchServicePlaceholder')} onValueChange={setServiceSearchQuery} />
                                                <CommandList>
                                                    <CommandEmpty>{isSearchingServices ? t('createDialog.searching') : tGeneral('noResults')}</CommandEmpty>
                                                    <CommandGroup>
                                                        {serviceSearchResults.map(service => (
                                                            <CommandItem key={service.id} value={service.name} onSelect={() => {
                                                                setAppointment(prev => {
                                                                    const isSelected = prev.services.some(s => s.id === service.id);
                                                                    return { ...prev, services: isSelected ? prev.services.filter(s => s.id !== service.id) : [...prev.services, service] };
                                                                });
                                                            }}>
                                                                <Checkbox checked={appointment.services.some(s => s.id === service.id)} className="mr-2" />
                                                                <span>{service.name}</span>
                                                            </CommandItem>
                                                        ))}
                                                    </CommandGroup>
                                                    {canCreateService && serviceSearchQuery.trim() && (
                                                        <div className={cn('border-t', serviceSearchResults.length === 0 && 'border-t-0')}>
                                                            {isCreatingService ? (
                                                                <div className="p-2 space-y-1.5">
                                                                    <p className="text-xs text-muted-foreground px-1">
                                                                        Este servicio se creará automáticamente
                                                                    </p>
                                                                    <div className="flex items-center gap-2 px-1">
                                                                        <span className="text-sm flex-1 truncate font-medium">"{serviceSearchQuery}"</span>
                                                                        <Button
                                                                            size="sm"
                                                                            className="bg-green-600 hover:bg-green-700 text-white shrink-0"
                                                                            onClick={handleCreateServiceInline}
                                                                            disabled={isSavingService}
                                                                            type="button"
                                                                        >
                                                                            {isSavingService && <Loader2 className="h-3 w-3 animate-spin mr-1" />}
                                                                            Guardar
                                                                        </Button>
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <button
                                                                    className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent cursor-pointer text-left"
                                                                    onClick={() => setIsCreatingService(true)}
                                                                    type="button"
                                                                >
                                                                    <Plus className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                                                    <span className="truncate">Crear "{serviceSearchQuery}"</span>
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                </CommandList>
                                            </Command>
                                        </PopoverContent>
                                    </Popover>
                                    {appointment.services.length > 0 && (
                                        <div className="p-2 border rounded-md mt-2">
                                            <Label className="text-xs text-muted-foreground">{t('createDialog.selectedServices')}</Label>
                                            <div className="flex flex-wrap gap-1 mt-1">
                                                {appointment.services.map(service => (
                                                    <Badge key={service.id} variant="secondary">
                                                        {service.name}
                                                        {!readOnlyFields?.services && (
                                                            <Button variant="ghost" size="icon" className="h-4 w-4 ml-1 hover:bg-transparent" onClick={() => setAppointment(prev => ({ ...prev, services: prev.services.filter(s => s.id !== service.id) }))}>
                                                                <X className="h-3 w-3" />
                                                            </Button>
                                                        )}
                                                    </Badge>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    {appointment.services.some(s => s.service_type === 'workflow') && (isLoadingWorkflowSteps || workflowSteps.length > 0) && (
                                        <Alert className="mt-2 border-primary/30 bg-primary/5">
                                            <ClipboardList className="h-4 w-4 text-primary shrink-0" />
                                            <AlertTitle className="text-sm">{t('createDialog.workflowServiceTitle')}</AlertTitle>
                                            <AlertDescription className="text-xs text-muted-foreground space-y-1">
                                                {isLoadingWorkflowSteps ? (
                                                    <p className="flex items-center gap-1.5"><Loader2 className="h-3 w-3 animate-spin" />{t('createDialog.workflowStepsLoading')}</p>
                                                ) : (
                                                    <>
                                                        <p>{t('createDialog.workflowServiceDescription', { steps: workflowSteps.length })}</p>
                                                        {workflowSteps.length > 0 && (
                                                            <ol className="mt-1.5 space-y-1 pl-1">
                                                                {workflowSteps.map((step) => {
                                                                    const offsetLabel = step.offset_min_days === step.offset_max_days
                                                                        ? (step.offset_min_days > 0 ? `+${step.offset_min_days}d` : null)
                                                                        : `+${step.offset_min_days}–${step.offset_max_days}d`;
                                                                    return (
                                                                        <li key={step.id} className="flex items-start gap-1.5">
                                                                            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary/20 text-[9px] font-bold text-primary shrink-0 mt-0.5">{step.position}</span>
                                                                            <span className="flex-1 text-foreground/80 leading-snug">{step.step_name}</span>
                                                                            <span className="text-muted-foreground/70 shrink-0 tabular-nums">{offsetLabel}</span>
                                                                        </li>
                                                                    );
                                                                })}
                                                            </ol>
                                                        )}
                                                    </>
                                                )}
                                            </AlertDescription>
                                        </Alert>
                                    )}
                                </div>
                                <div className="space-y-2" data-help-id="appointments.field.doctor">
                                    <Label>{tColumns('doctor')}</Label>
                                    <Popover
                                        open={isDoctorLocked ? false : isDoctorSearchOpen}
                                        onOpenChange={(open) => { if (isDoctorLocked) return; setDoctorSearchOpen(open); if (!open) setDoctorSearchQuery(''); }}
                                    >
                                        <PopoverTrigger asChild>
                                            <Button
                                                variant="outline"
                                                className="w-full justify-start disabled:opacity-100"
                                                disabled={isDoctorLocked}
                                            >
                                                {appointment.doctor ? appointment.doctor.name : t('createDialog.selectDoctor')}
                                                {!isDoctorLocked && <ChevronsUpDown className="ml-auto h-4 w-4 shrink-0 opacity-50" />}
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                                            <Command>
                                                <CommandInput placeholder={t('createDialog.searchDoctorPlaceholder')} onValueChange={setDoctorSearchQuery} />
                                                <CommandList>
                                                    <CommandEmpty>{tGeneral('noResults')}</CommandEmpty>
                                                    <CommandGroup>
                                                        <CommandItem onSelect={() => { setAppointment(prev => ({ ...prev, doctor: null })); setDoctorSearchOpen(false); }}>
                                                            <Check className={cn("mr-2 h-4 w-4", !appointment.doctor ? "opacity-100" : "opacity-0")} />
                                                            {t('createDialog.none')}
                                                        </CommandItem>
                                                        {filteredDoctors.map(doctor => (
                                                            <CommandItem key={doctor.id} value={doctor.name} onSelect={() => {
                                                                const defaultCalendar = doctor.calendar_source_id
                                                                    ? calendars.find(c => String(c.id) === String(doctor.calendar_source_id)) ?? null
                                                                    : null;
                                                                setAppointment(prev => ({
                                                                    ...prev,
                                                                    doctor,
                                                                    ...(defaultCalendar ? { calendar: defaultCalendar } : {}),
                                                                }));
                                                                if (defaultCalendar) setErrors(prev => prev.filter(err => err !== 'calendar'));
                                                                setDoctorSearchOpen(false);
                                                            }}>
                                                                <Check className={cn("mr-2 h-4 w-4", appointment.doctor?.id === doctor.id ? "opacity-100" : "opacity-0")} />
                                                                {doctor.name}
                                                            </CommandItem>
                                                        ))}
                                                    </CommandGroup>
                                                </CommandList>
                                            </Command>
                                        </PopoverContent>
                                    </Popover>
                                </div>
                                <div className="space-y-2" data-help-id="appointments.field.calendar">
                                    <Label className={errors.includes('calendar') ? "text-destructive" : ""}>{t('createDialog.calendar')}</Label>
                                    <Popover open={isCalendarSearchOpen} onOpenChange={setCalendarSearchOpen}>
                                        <PopoverTrigger asChild>
                                            <Button variant="outline" className={cn("w-full justify-start", errors.includes('calendar') && "border-destructive text-destructive")}>
                                                {appointment.calendar ? appointment.calendar.name : t('createDialog.allCalendars')}
                                                <ChevronsUpDown className="ml-auto h-4 w-4 shrink-0 opacity-50" />
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                                            <Command>
                                                <CommandList>
                                                    <CommandGroup>
                                                        <CommandItem onSelect={() => { setAppointment(prev => ({ ...prev, calendar: null })); setCalendarSearchOpen(false); }}>
                                                            <Check className={cn("mr-2 h-4 w-4", !appointment.calendar ? "opacity-100" : "opacity-0")} />
                                                            {t('createDialog.allCalendars')}
                                                        </CommandItem>
                                                        {availableCalendars.map(calendar => (
                                                            <CommandItem key={calendar.id} value={calendar.name} onSelect={() => { setAppointment(prev => ({ ...prev, calendar })); setCalendarSearchOpen(false); setErrors(prev => prev.filter(err => err !== 'calendar')); }}>
                                                                <Check className={cn("mr-2 h-4 w-4", appointment.calendar?.id === calendar.id ? "opacity-100" : "opacity-0")} />
                                                                {calendar.name}
                                                            </CommandItem>
                                                        ))}
                                                    </CommandGroup>
                                                </CommandList>
                                            </Command>
                                        </PopoverContent>
                                    </Popover>
                                </div>
                            </div>
                            <div className="space-y-4">
                                <div className="space-y-2" data-help-id="appointments.field.date">
                                    <Label htmlFor="date" className={errors.includes('date') ? "text-destructive" : ""}>{t('createDialog.date')}</Label>
                                    <DatePickerInput value={appointment.date} onChange={value => { setHasBeenEdited(true); setAppointment(prev => ({ ...prev, date: value })); setErrors(prev => prev.filter(err => err !== 'date')); }} className={errors.includes('date') ? "border-destructive" : ""} />
                                </div>
                                <div className="space-y-2" data-help-id="appointments.field.time">
                                    <Label htmlFor="time" className={errors.includes('time') ? "text-destructive" : ""}>{t('createDialog.time')}</Label>
                                    <Input id="time" type="time" value={appointment.time} onChange={e => { setHasBeenEdited(true); setAppointment(prev => ({ ...prev, time: e.target.value })); setErrors(prev => prev.filter(err => err !== 'time')); }} className={errors.includes('time') ? "border-destructive" : ""} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="durationMinutes">{t('createDialog.durationMinutes')}</Label>
                                    <Input
                                        id="durationMinutes"
                                        type="number"
                                        min={0}
                                        step={5}
                                        inputMode="numeric"
                                        placeholder={t('createDialog.durationMinutesPlaceholder')}
                                        value={durationInput}
                                        onFocus={() => { durationFocusedRef.current = true; }}
                                        onChange={e => handleDurationMinutesChange(e.target.value)}
                                        onBlur={handleDurationBlur}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="endTime">{t('createDialog.endTime')}</Label>
                                    <Input id="endTime" type="time" value={appointment.endTime} readOnly tabIndex={-1} className="bg-muted/50 text-muted-foreground cursor-default" />
                                </div>
                                <div className="space-y-2" data-help-id="appointments.field.notes">
                                    <Label htmlFor="notes">{t('createDialog.notes')}</Label>
                                    <Textarea id="notes" value={appointment.notes} onChange={e => { setHasBeenEdited(true); setAppointment(prev => ({ ...prev, notes: e.target.value })); }} />
                                </div>
                                {/* No aplica al reagendar (la cita nueva es de un turno ya pedido) ni a
                                    los eventos importados de Google. */}
                                {!isReschedule && !isImportedFromGoogle && (
                                    <div className="flex items-start gap-2.5" data-help-id="appointments.field.walk-in">
                                        <Checkbox
                                            id="walkIn"
                                            className="mt-0.5"
                                            checked={appointment.isWalkIn === true}
                                            onCheckedChange={checked => { setHasBeenEdited(true); setAppointment(prev => ({ ...prev, isWalkIn: checked === true })); }}
                                        />
                                        <div className="space-y-0.5">
                                            <Label htmlFor="walkIn" className="cursor-pointer leading-snug">{t('createDialog.walkIn')}</Label>
                                            <p className="text-xs text-muted-foreground">{t('createDialog.walkInHint')}</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Clinic Session Section — only when editing; hidden for brand-new appointments */}
                        {editingAppointment && (
                        <div className="border-t px-6 pt-4 pb-2">
                            <div className="flex items-center gap-2 mb-3">
                                <Stethoscope className="h-4 w-4 text-muted-foreground" />
                                <span className="text-sm font-medium">{t('clinicSession')}</span>
                            </div>
                            <div className="space-y-2">
                                {isLoadingLinkedSession ? (
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        <span>{t('checking')}</span>
                                    </div>
                                ) : linkedSession ? (
                                    <div className="flex items-center justify-between rounded-md border p-3">
                                        <div className="space-y-0.5">
                                            <p className="text-sm font-medium">{linkedSession.procedimiento_realizado || '—'}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {linkedSession.fecha_sesion} · {linkedSession.doctor_name}
                                            </p>
                                        </div>
                                        <Button type="button" variant="outline" size="sm" onClick={() => setIsSessionDialogOpen(true)}>
                                            {t('editSession')}
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="flex items-center justify-between">
                                        <p className="text-sm text-muted-foreground">{t('noLinkedSession')}</p>
                                        <Button type="button" variant="outline" size="sm" onClick={() => setIsSessionDialogOpen(true)}>
                                            {t('createSession')}
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                        )}

                        {!editingAppointment && (availabilityStatus === 'unavailable' || availabilityStatus === 'checking') && (
                            <div className="border-t pt-4 px-6 mb-4">
                                <h3 className="text-lg font-medium mb-4 text-center">{t('createDialog.suggestedTimes')}</h3>
                                <ScrollArea className="h-72">
                                    {availabilityStatus === 'checking' ? <p>{t('checking')}</p> : (
                                        <RadioGroup
                                            value={
                                                appointment.date && appointment.time && appointment.doctor && appointment.calendar
                                                    ? `${appointment.date}|${appointment.time}|${appointment.doctor.id}|${appointment.calendar.id}`
                                                    : undefined
                                            }
                                            onValueChange={(value) => {
                                                const [date, time, doctorId, calendarId] = value.split('|');
                                                const doctor = allDoctors.find(d => d.id === doctorId);
                                                const calendar = calendars.find(c => c.id === calendarId || c.name === calendarId);
                                                setAppointment(prev => ({ ...prev, date, time, doctor: doctor || null, calendar: calendar || null }));
                                                setErrors(prev => prev.filter(err => !['date', 'time', 'calendar'].includes(err)));
                                            }}
                                            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pr-2"
                                        >
                                            {suggestedTimes.map((suggestion) => {
                                                const value = `${suggestion.date}|${suggestion.time}|${suggestion.doctor.id}|${suggestion.calendarId ?? suggestion.calendar}`;
                                                const isSelected =
                                                    appointment.date === suggestion.date &&
                                                    appointment.time === suggestion.time &&
                                                    String(appointment.doctor?.id ?? '') === String(suggestion.doctor.id) &&
                                                    (String(appointment.calendar?.id ?? '') === String(suggestion.calendarId) ||
                                                        appointment.calendar?.name === suggestion.calendar);

                                                return (
                                                    <Label
                                                        key={suggestion.id}
                                                        htmlFor={suggestion.id}
                                                        className={cn(
                                                            "relative flex flex-col gap-1.5 rounded-lg border p-3 cursor-pointer transition-colors text-sm font-normal",
                                                            isSelected
                                                                ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                                                : "bg-muted/40 hover:bg-muted border-transparent"
                                                        )}
                                                    >
                                                        <RadioGroupItem value={value} id={suggestion.id} className="sr-only" />
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <CalendarDays className="h-4 w-4 shrink-0 opacity-70" />
                                                            <span>{suggestion.date}</span>
                                                            <span className="opacity-50">|</span>
                                                            <Clock className="h-4 w-4 shrink-0 opacity-70" />
                                                            <span>{suggestion.time}</span>
                                                        </div>
                                                        <div className="flex items-center gap-1.5">
                                                            <UserRound className="h-4 w-4 shrink-0 opacity-70" />
                                                            <span className="truncate">{suggestion.doctor.name}</span>
                                                        </div>
                                                        <div className="flex items-center gap-1.5">
                                                            <MapPin className="h-4 w-4 shrink-0 opacity-70" />
                                                            <span className="truncate">{suggestion.calendar}</span>
                                                        </div>
                                                    </Label>
                                                );
                                            })}
                                        </RadioGroup>
                                    )}
                                    {availabilityStatus === 'unavailable' && suggestedTimes.length === 0 && (
                                        <p className="text-sm text-muted-foreground text-center pt-10">{t('noSuggestions')}</p>
                                    )}
                                </ScrollArea>
                            </div>
                        )}
                    </DialogBody>
                    <DialogFooter className="flex-row justify-end gap-2 space-x-0">
                        <DialogCancelButton variant="outline" disabled={isSavingAppointment}>{t('createDialog.cancel')}</DialogCancelButton>
                        <Button
                            type="button"
                            data-help-id="appointments.btn.save"
                            onClick={() => { void handleSave(); }}
                            loading={isSavingAppointment}
                            disabled={isSessionDialogOpen || isSavingAppointment}
                        >
                            {isReschedule ? tReschedule('submit') : t('createDialog.save')}
                        </Button>
                    </DialogFooter>
                </DialogContent>

                {/* Clinic Session Dialog */}
                <ClinicSessionDialog
                    open={isSessionDialogOpen}
                    onOpenChange={(open) => {
                        if (!open && pendingAppointmentPayload) {
                            // If user closes the dialog when there's a pending appointment,
                            // cancel the whole flow - don't create anything
                            setPendingAppointmentPayload(null);
                            setHasPendingSession(false);
                            setIsSessionDialogOpen(open);
                            return;
                        }
                        if (!open && hasPendingSession) {
                            // Prevent closing without saving session - show confirmation
                            toast({
                                title: tToasts('pendingSessionTitle') || 'Session pending',
                                description: tToasts('pendingSessionDesc') || 'Please complete the clinical session before closing.',
                                variant: 'destructive',
                            });
                            return;
                        }
                        setIsSessionDialogOpen(open);
                    }}
                    existingSession={linkedSession ?? undefined}
                    showAttachments={true}
                    quoteId={appointment.quote?.id || editingAppointment?.quote_id}
                    appointmentId={editingAppointment?.id || pendingSaveResult?.result?.appointment_id || pendingSaveResult?.result?.id}
                    userId={appointment.user?.id || editingAppointment?.patientId || ''}
                    patientName={appointment.user?.name || editingAppointment?.patientName}
                    onSave={handleSaveSession}
                    prefillData={{
                        doctor_id: appointment.doctor?.id || '',
                        doctor_name: appointment.doctor?.name || '',
                        procedimiento_realizado: appointment.services.map(s => s.name).join(', '),
                    }}
                    prefillTreatments={prefillTreatments}
                    // NEW: Pass pending appointment data when creating together with session
                    pendingAppointmentData={pendingAppointmentPayload ? {
                        start: pendingAppointmentPayload.start,
                        end: pendingAppointmentPayload.end,
                        doctor_id: pendingAppointmentPayload.doctor_id,
                        doctor_name: pendingAppointmentPayload.doctor_name,
                        patient_id: pendingAppointmentPayload.patient_id,
                        patient_name: pendingAppointmentPayload.patient_name,
                        service_ids: pendingAppointmentPayload.service_ids,
                        service_names: pendingAppointmentPayload.service_names,
                        notes: pendingAppointmentPayload.notes,
                        calendar_source_id: pendingAppointmentPayload.calendar_source_id,
                        quote_id: pendingAppointmentPayload.quote_id,
                    } : undefined}
                />

                {/* Quick Quote Dialog */}
                <QuoteFormDialog
                    open={isQuickQuoteOpen}
                    onOpenChange={setIsQuickQuoteOpen}
                    initialData={{ user: appointment.user }}
                    onQuoteCreated={async (quote) => {
                        setUserQuotes(prev => [quote, ...prev]);
                        setAppointment(prev => ({ ...prev, quote }));

                        // Pre-load services from the newly created quote
                        setIsLoadingQuoteServices(true);
                        try {
                            const quoteServices = await getServicesByQuoteId(quote.id);
                            setAppointment(prev => ({ ...prev, services: quoteServices }));
                        } catch (error) {
                            console.error('Failed to load services from new quote:', error);
                        } finally {
                            setIsLoadingQuoteServices(false);
                        }
                    }}
                />
            </Dialog>

            {/* Treatment Plan Review Dialog — shown after saving a workflow-service appointment */}
            {pendingSequence && (
                <TreatmentPlanReviewDialog
                    open={isPlanReviewOpen}
                    onOpenChange={(open) => {
                        setIsPlanReviewOpen(open);
                        if (!open) {
                            flushPendingWorkflowSaveSuccess();
                            setPendingSequence(null);
                            setFirstAppointmentId(undefined);
                            setPendingWorkflowSaveResult(null);
                        }
                    }}
                    pendingSequence={pendingSequence}
                    firstAppointmentId={firstAppointmentId}
                    onCreated={() => {
                        flushPendingWorkflowSaveSuccess();
                        setPendingSequence(null);
                        setFirstAppointmentId(undefined);
                        setPendingWorkflowSaveResult(null);
                    }}
                />
            )}

            {futureConfirm && (
                <FutureAppointmentsConfirmDialog
                    open={!!futureConfirm}
                    onOpenChange={(open) => { if (!open) setFutureConfirm(null); }}
                    patientName={futureConfirm.patientName}
                    appointments={futureConfirm.appointments}
                    onConfirm={() => {
                        setFutureConfirm(null);
                        skipFutureCheckRef.current = true;
                        void handleSave();
                    }}
                    onCancel={() => setFutureConfirm(null)}
                />
            )}

            <PatientCreateDialog
                open={createPatient.open}
                onOpenChange={(open) => setCreatePatient((s) => ({ ...s, open }))}
                initialName={createPatient.initialName}
                // Botón Cancelar + confirmación al cerrar (Escape, X) con datos cargados.
                showCancelAction
                withDependents
                onCreated={applyPatient}
                onSelectExisting={applyPatient}
            />
        </>
    );
}
