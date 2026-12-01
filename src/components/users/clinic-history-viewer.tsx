'use client';

import { AppointmentPanel } from '@/components/appointments/AppointmentPanel';
import { CancellationNoteDialog } from '@/components/appointments/CancellationNoteDialog';
import { AestheticSessionSheet } from '@/components/users/aesthetic-record/aesthetic-session-sheet';
import { AestheticSessionPreview } from '@/components/users/aesthetic-record/aesthetic-session-preview';
import { AestheticSessionDetails, AestheticStatusChip, aestheticSessionPreview, useAestheticSessions } from '@/components/users/aesthetic-record/aesthetic-timeline';
import { isOpenStatus } from '@/components/users/aesthetic-record/session-status';
import { DentalRecordViewer } from '@/components/users/dental-record/dental-record-viewer';
import { OdontogramSessionPreview } from '@/components/users/dental-record/odontogram-session-preview';
import { getProcedure } from '@/components/users/dental-record/odontogram-catalog';
import { groupTeethByCondition } from '@/components/users/dental-record/odontogram-state';
import { useHelpScope } from '@/components/help/help-scope';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command';
import { DatePickerInput } from '@/components/ui/date-picker';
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
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { ResizableSheet, SheetTitle } from '@/components/ui/resizable-sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { API_ROUTES } from '@/constants/routes';
import { normalizeAppointmentStatus, normalizeCancellationReason } from '@/constants/appointment-status';
import { useAppointmentStatusDisplay } from '@/hooks/useAppointmentStatusDisplay';
import { useAsyncAction } from '@/hooks/use-async-action';
import { composeHelpId } from '@/lib/help/help-id';
import { usePanelWidth } from '@/hooks/use-panel-width';
import { statusBadgeClassNames, statusBadgeInlineStyle } from '@/lib/appointment-status-display';
import { readAppointmentWalkIn } from '@/lib/appointment-walk-in';
import { getStatusIcon } from '@/components/appointments/status-icons';
import { useAppointmentStatus } from '@/hooks/use-appointment-status';
import { AppointmentStatusMenu } from '@/components/appointments/AppointmentStatusMenu';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { usePrintDocument } from '@/hooks/usePrintDocument';
import { usePermissions } from '@/hooks/usePermissions';
import { useReadOnly } from '@/components/patient-portal/read-only-context';
import { AESTHETIC_RECORD_PERMISSIONS, BUSINESS_CONFIG_PERMISSIONS, CLINICAL_HISTORY_PERMISSIONS, PERIO_RECORD_PERMISSIONS } from '@/constants/permissions';
import { AllergyItem, ClinicDocument, FamilyHistoryItem, MedicationCatalogItem, MedicationItem, PatientHabits as PatientHabitsType, PersonalHistoryItem, SessionAttachmentDocument, useClinicHistory } from '@/hooks/useClinicHistory';
import { AestheticBodyFigure, AestheticSession, Appointment, AppointmentStatus, Calendar, CancellationReason, PatientSession, PerioExam, SessionPrefillData } from '@/lib/types';
import { cn, formatDisplayDateWithWeekday } from '@/lib/utils';
import { isSessionLockedError, useAestheticErrorMessage } from '@/components/users/aesthetic-record/aesthetic-errors';
import { deleteAestheticSession } from '@/services/aesthetic-record';
import { deletePerioExam } from '@/services/perio-record';
import { isExamLockedError, usePerioErrorMessage } from '@/components/users/perio-record/perio-errors';
import { PerioSessionSheet } from '@/components/users/perio-record/perio-session-sheet';
import { PerioExamDetails, PerioExamPreview, PerioStatusChip, usePerioExamSummary, usePerioExams } from '@/components/users/perio-record/perio-timeline';
import { api } from '@/services/api';
import { addYears, format, isBefore, isValid, parseISO } from 'date-fns';
import { getDateFnsLocale } from '@/lib/locale';
import {
    AlertTriangle,
    CalendarCheck,
    CalendarSync,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronUp,
    ChevronsUpDown,
    Clock,
    Edit3,
    Eye,
    File,
    FileText,
    FolderArchive,
    GitCompareArrows,
    GlassWater,
    Heart,
    Loader2,
    MoreHorizontal,
    Pill,
    Plus,
    Printer,
    RotateCcw,
    SlidersHorizontal,
    Smile,
    Sparkles,
    Activity,
    Stethoscope,
    Trash2,
    Upload,
    User,
    Wind,
    X,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';
import { MAX_FILE_SIZE, ALLOWED_FILE_TYPES } from '@/constants/files';
import { ClinicSessionDialog, type ClinicSessionFormData } from '@/components/clinic-session-dialog';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import * as React from 'react';

/**
 * Inline "create new" row shown at the bottom of a catalog combobox when the
 * typed term doesn't match an existing entry — mirrors the appointment form's
 * inline patient/service creation.
 */
function CatalogCreateRow({ label, isCreating, onCreate }: { label: string; isCreating: boolean; onCreate: () => void }) {
    return (
        <button
            type="button"
            onClick={onCreate}
            disabled={isCreating}
            className="flex w-full items-center gap-2 border-t px-2 py-2 text-left text-sm hover:bg-accent disabled:opacity-50"
        >
            {isCreating ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />}
            <span className="truncate">{label}</span>
        </button>
    );
}

interface ClinicHistoryViewerProps {
    userId: string;
    userName?: string;
    createSessionTrigger?: number;
    createOdontogramTrigger?: number;
    createAestheticTrigger?: number;
    /** The parent must reset its counter here, or the next mount opens a new draft */
    onAestheticTriggerConsumed?: () => void;
    /** Bump to start a new periodontogram (one-shot, like the aesthetic trigger) */
    createPerioTrigger?: number;
    onPerioTriggerConsumed?: () => void;
    /** Patient's sex, for the body figure of their first aesthetic session */
    patientSex?: AestheticBodyFigure | null;
    sessionPrefill?: SessionPrefillData | null;
    isDoctorMode?: boolean;
    onSessionCreated?: (sesionId: number, stepId?: string) => void;
    editSessionId?: number | null;
    onClinicalDataChange?: () => void;
    deepLinkView?: string;
    onEditAppointment?: (appointment: Appointment) => void;
    /** Se incrementa desde afuera para releer las citas (p. ej. tras guardar una). */
    refreshAppointmentsTrigger?: number;
    readOnly?: boolean;
}

export function ClinicHistoryViewer({ userId, userName, createSessionTrigger = 0, createOdontogramTrigger = 0, createAestheticTrigger = 0, onAestheticTriggerConsumed, createPerioTrigger = 0, onPerioTriggerConsumed, patientSex, sessionPrefill, onSessionCreated, editSessionId, onClinicalDataChange, onEditAppointment, refreshAppointmentsTrigger = 0, isDoctorMode = false, readOnly = false }: ClinicHistoryViewerProps) {
    const {
        patientSessions,
        isLoadingPatientSessions,
        refreshAll,
        createSession,
        updateSession,
        deleteSession,
        fetchDoctors,
        doctors,
        isLoadingDoctors,
        isSubmittingSession,
        getSessionAttachment,
    } = useClinicHistory();

    const [patientAppointments, setPatientAppointments] = React.useState<Appointment[]>([]);
    const [isLoadingPatientAppointments, setIsLoadingPatientAppointments] = React.useState(false);
    // Fetched once and awaited by the appointments mapping — a plain ref filled by
    // a parallel effect could still be empty when the appointments resolve first,
    // leaving every appointment without its `calendar_name` (room).
    const calendarsPromiseRef = React.useRef<Promise<Calendar[]> | null>(null);
    const loadCalendars = React.useCallback(() => {
        if (!calendarsPromiseRef.current) {
            calendarsPromiseRef.current = api.get(API_ROUTES.CALENDARS)
                .then((data: any) => {
                    const list = Array.isArray(data) ? data : (data?.calendars || data?.data || data?.result || []);
                    return list.map((c: any) => ({ id: String(c.id), name: c.name } as Calendar));
                })
                .catch(() => [] as Calendar[]);
        }
        return calendarsPromiseRef.current;
    }, []);

    const fetchPatientAppointments = React.useCallback(async (currentUserId: string) => {
        if (!currentUserId) return;
        setIsLoadingPatientAppointments(true);
        try {
            const calendarList = await loadCalendars();
            const now = new Date();
            const formatDate = (d: Date) => format(d, 'yyyy-MM-dd HH:mm:ss');
            const data = await api.get(API_ROUTES.USERS_APPOINTMENTS, {
                startingDateAndTime: formatDate(addYears(now, -10)),
                endingDateAndTime: formatDate(addYears(now, 2)),
                user_id: currentUserId,
            });
            let raw: any[] = [];
            if (Array.isArray(data) && data.length > 0 && 'json' in data[0]) {
                raw = data.map((item: any) => item.json);
            } else if (Array.isArray(data)) {
                raw = data;
            }
            const appointments: Appointment[] = raw.map((apiAppt: any) => {
                const startNode = apiAppt.start_time || apiAppt.start;
                const dtStr = typeof startNode === 'string' ? startNode : startNode?.dateTime;
                if (!dtStr) return null;
                const dt = parseISO(dtStr.replace(/Z$/, ''));
                if (isNaN(dt.getTime())) return null;
                const endNode = apiAppt.end_time || apiAppt.end;
                const calendarSourceId = apiAppt.calendar_source_id != null ? String(apiAppt.calendar_source_id) : '';
                const calendar = calendarList.find((c: Calendar) => String(c.id) === calendarSourceId);
                return {
                    id: String(apiAppt.appointment_id || apiAppt.appointmentId || apiAppt.appointmentid || apiAppt.id),
                    patientId: currentUserId,
                    patientName: apiAppt.patient_name || apiAppt.patientName || apiAppt.patientname || userName || '',
                    patientEmail: apiAppt.patient_email || apiAppt.patientEmail || apiAppt.patientemail,
                    patientPhone: apiAppt.patient_phone || apiAppt.patientPhone || apiAppt.patientphone,
                    doctorId: String(apiAppt.doctor_id || apiAppt.doctorId || apiAppt.doctorid || ''),
                    doctorName: apiAppt.doctor_name || apiAppt.doctorName || apiAppt.doctorname || '',
                    doctorEmail: apiAppt.doctor_email || apiAppt.doctorEmail || apiAppt.doctoremail || '',
                    summary: apiAppt.summary || 'Cita',
                    description: apiAppt.description || '',
                    notes: apiAppt.notes || '',
                    date: format(dt, 'yyyy-MM-dd'),
                    time: format(dt, 'HH:mm'),
                    status: normalizeAppointmentStatus(apiAppt.status),
                    cancellation_reason: normalizeCancellationReason(
                        apiAppt.cancellation_reason || apiAppt.cancellationReason || apiAppt.cancellationreason,
                    ),
                    is_walk_in: readAppointmentWalkIn(apiAppt),
                    cancellation_note: apiAppt.cancellation_note || apiAppt.cancellationNote || apiAppt.cancellationnote || null,
                    created_at: apiAppt.created_at || apiAppt.createdat,
                    google_calendar_id: apiAppt.google_calendar_id || apiAppt.googleCalendarId || undefined,
                    googleEventId: apiAppt.google_event_id || apiAppt.googleEventId || apiAppt.googleeventid || apiAppt.id,
                    calendar_source_id: calendarSourceId,
                    calendar_name: apiAppt.organizer?.displayName || calendar?.name || apiAppt.calendar_name,
                    color: apiAppt.color,
                    start: typeof startNode === 'string' ? { dateTime: startNode } : startNode,
                    end: typeof endNode === 'string' ? { dateTime: endNode } : endNode,
                    services: Array.isArray(apiAppt.services) ? apiAppt.services.map((s: any) => ({
                        id: String(s.id),
                        name: s.name || '',
                        price: Number(s.price || 0),
                        category: '',
                        duration_minutes: Number(s.duration_minutes) || 0,
                        is_active: true,
                    })) : [],
                    quote_id: apiAppt.quote_id || apiAppt.quoteId || apiAppt.quoteid || undefined,
                    quote_doc_no: apiAppt.quote_doc_no || apiAppt.quoteDocNo || apiAppt.quotedocno || apiAppt.doc_no || apiAppt.docNo || apiAppt.docno || undefined,
                    invoice_id: apiAppt.invoice_id || apiAppt.invoiceId || null,
                } as Appointment;
            }).filter(Boolean) as Appointment[];
            setPatientAppointments(appointments);
        } catch {
            setPatientAppointments([]);
        } finally {
            setIsLoadingPatientAppointments(false);
        }
    }, [userName, loadCalendars]);

    React.useEffect(() => {
        if (userId) {
            refreshAll(userId);
            fetchPatientAppointments(userId);
        }
    }, [userId, refreshAll, fetchPatientAppointments]);

    // Optimistically reflect a status change in the local appointments list.
    // The backend is eventually consistent, so we update local state rather than
    // re-fetching immediately (which could read back the stale status).
    const handleAppointmentStatusUpdated = React.useCallback(
        (
            appointmentId: string,
            newStatus: AppointmentStatus,
            extra?: { cancellation_reason?: CancellationReason | null; cancellation_note?: string | null },
        ) => {
            setPatientAppointments(prev =>
                prev.map(a =>
                    a.id === appointmentId
                        ? {
                            ...a,
                            status: newStatus,
                            cancellation_reason: newStatus === 'cancelled' ? extra?.cancellation_reason ?? null : null,
                            cancellation_note: newStatus === 'cancelled' ? extra?.cancellation_note ?? null : null,
                        }
                        : a,
                ),
            );
        },
        [],
    );

    const [localSessionTrigger, setLocalSessionTrigger] = React.useState(0);
    const [localOdontogramTrigger, setLocalOdontogramTrigger] = React.useState(0);
    const [localAestheticTrigger, setLocalAestheticTrigger] = React.useState(0);
    const [localPerioTrigger, setLocalPerioTrigger] = React.useState(0);

    React.useEffect(() => {
        if (createSessionTrigger > 0) {
            setLocalSessionTrigger(t => t + 1);
        }
    }, [createSessionTrigger]);

    // Releer las citas cuando el consumidor guarda una desde afuera del timeline.
    React.useEffect(() => {
        if (refreshAppointmentsTrigger > 0) {
            fetchPatientAppointments(userId);
        }
    }, [refreshAppointmentsTrigger, userId, fetchPatientAppointments]);

    React.useEffect(() => {
        if (createOdontogramTrigger > 0) {
            setLocalOdontogramTrigger(t => t + 1);
        }
    }, [createOdontogramTrigger]);

    // One-shot: this viewer remounts when the tab changes, so an unconsumed counter would open a new
    // draft on every return to the tab, even for another patient.
    React.useEffect(() => {
        if (createAestheticTrigger > 0) {
            setLocalAestheticTrigger(t => t + 1);
            onAestheticTriggerConsumed?.();
        }
    }, [createAestheticTrigger]); // eslint-disable-line react-hooks/exhaustive-deps

    React.useEffect(() => {
        if (createPerioTrigger > 0) {
            setLocalPerioTrigger(t => t + 1);
            onPerioTriggerConsumed?.();
        }
    }, [createPerioTrigger]); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <div className="pt-1">
                        <TreatmentTimeline
                            sessions={patientSessions}
                            appointments={patientAppointments}
                            isLoading={isLoadingPatientSessions}
                            isLoadingAppointments={isLoadingPatientAppointments}
                            userId={userId}
                            userName={userName}
                            doctors={doctors}
                            isLoadingDoctors={isLoadingDoctors}
                            isSubmittingSession={isSubmittingSession}
                            onCreateSession={createSession}
                            onUpdateSession={updateSession}
                            onDeleteSession={deleteSession}
                            onFetchDoctors={fetchDoctors}
                            onRefreshAll={refreshAll}
                            onLoadSessionAttachment={getSessionAttachment}
                            createTrigger={localSessionTrigger}
                            onTriggerConsumed={() => setLocalSessionTrigger(0)}
                            createOdontogramTrigger={localOdontogramTrigger}
                            onOdontogramTriggerConsumed={() => setLocalOdontogramTrigger(0)}
                            createAestheticTrigger={localAestheticTrigger}
                            onAestheticTriggerConsumed={() => setLocalAestheticTrigger(0)}
                            createPerioTrigger={localPerioTrigger}
                            onPerioTriggerConsumed={() => setLocalPerioTrigger(0)}
                            patientSex={patientSex}
                            sessionPrefill={sessionPrefill}
                            onSessionCreated={onSessionCreated}
                            editSessionId={editSessionId}
                            onRefreshAppointments={() => fetchPatientAppointments(userId)}
                            onAppointmentStatusUpdated={handleAppointmentStatusUpdated}
                            onEditAppointment={onEditAppointment}
                            isDoctorMode={isDoctorMode}
                            readOnly={readOnly}
                        />
        </div>
    );
}

export function AnamnesisViewer({ userId, onClinicalDataChange, readOnly = false }: { userId: string; onClinicalDataChange?: () => void; readOnly?: boolean }) {
    const {
        personalHistory, isLoadingPersonalHistory,
        familyHistory, isLoadingFamilyHistory,
        allergies, isLoadingAllergies,
        medications, isLoadingMedications,
        patientHabits, isLoadingPatientHabits,
        ailmentsCatalog, medicationsCatalog,
        isLoadingAilmentsCatalog, isLoadingMedicationsCatalog,
        isSubmittingPersonal, isSubmittingFamily, isSubmittingAllergy, isSubmittingMedication, isSubmittingHabits,
        createPersonalHistory, updatePersonalHistory, deletePersonalHistory,
        createFamilyHistory, updateFamilyHistory, deleteFamilyHistory,
        createAllergy, updateAllergy, deleteAllergy,
        createMedication, updateMedication, deleteMedication,
        updatePatientHabits, fetchAilmentsCatalog, fetchMedicationsCatalog,
        refreshAll,
    } = useClinicHistory();

    React.useEffect(() => {
        if (userId) refreshAll(userId);
    }, [userId, refreshAll]);

    return (
        <AnamnesisSection
            userId={userId}
            personalHistory={personalHistory}
            isLoadingPersonalHistory={isLoadingPersonalHistory}
            familyHistory={familyHistory}
            isLoadingFamilyHistory={isLoadingFamilyHistory}
            allergies={allergies}
            isLoadingAllergies={isLoadingAllergies}
            medications={medications}
            isLoadingMedications={isLoadingMedications}
            patientHabits={patientHabits}
            isLoadingPatientHabits={isLoadingPatientHabits}
            ailmentsCatalog={ailmentsCatalog}
            medicationsCatalog={medicationsCatalog}
            isLoadingAilmentsCatalog={isLoadingAilmentsCatalog}
            isLoadingMedicationsCatalog={isLoadingMedicationsCatalog}
            isSubmittingPersonal={isSubmittingPersonal}
            isSubmittingFamily={isSubmittingFamily}
            isSubmittingAllergy={isSubmittingAllergy}
            isSubmittingMedication={isSubmittingMedication}
            isSubmittingHabits={isSubmittingHabits}
            onCreatePersonalHistory={createPersonalHistory}
            onUpdatePersonalHistory={updatePersonalHistory}
            onDeletePersonalHistory={deletePersonalHistory}
            onCreateFamilyHistory={createFamilyHistory}
            onUpdateFamilyHistory={updateFamilyHistory}
            onDeleteFamilyHistory={deleteFamilyHistory}
            onCreateAllergy={createAllergy}
            onUpdateAllergy={updateAllergy}
            onDeleteAllergy={deleteAllergy}
            onCreateMedication={createMedication}
            onUpdateMedication={updateMedication}
            onDeleteMedication={deleteMedication}
            onUpdatePatientHabits={updatePatientHabits}
            onFetchAilmentsCatalog={fetchAilmentsCatalog}
            onFetchMedicationsCatalog={fetchMedicationsCatalog}
            onClinicalDataChange={onClinicalDataChange}
            readOnly={readOnly}
        />
    );
}

export function DocumentsViewer({ userId, createTrigger = 0, documentsOnly = false, readOnly = false }: { userId: string; createTrigger?: number; documentsOnly?: boolean; readOnly?: boolean }) {
    const {
        documents, isLoadingDocuments, uploadDocument, deleteDocument, getDocumentContent,
        sessionAttachments, isLoadingSessionAttachments, getSessionAttachment,
        refreshAll, fetchDocuments, fetchSessionAttachments,
    } = useClinicHistory();

    React.useEffect(() => {
        if (!userId) return;
        // documentsOnly skips the full clinic-history reload (anamnesis, allergies…)
        // for hosts that only show the documents gallery.
        if (documentsOnly) {
            fetchDocuments(userId);
            fetchSessionAttachments(userId);
        } else {
            refreshAll(userId);
        }
    }, [userId, refreshAll, fetchDocuments, fetchSessionAttachments, documentsOnly]);

    const galleryItems = React.useMemo<GalleryItem[]>(() => [
        ...documents.map((doc): GalleryItem => ({ origin: 'document', ...doc })),
        ...sessionAttachments.map((att): GalleryItem => ({ origin: 'session', ...att })),
    ], [documents, sessionAttachments]);

    return (
        <EnhancedDocumentsGallery
            documents={galleryItems}
            isLoading={isLoadingDocuments || isLoadingSessionAttachments}
            userId={userId}
            uploadDocument={uploadDocument}
            deleteDocument={deleteDocument}
            getDocumentContent={getDocumentContent}
            getSessionAttachment={getSessionAttachment}
            createTrigger={createTrigger}
            readOnly={readOnly}
        />
    );
}

interface AnamnesisSectionProps {
    userId: string;
    personalHistory: PersonalHistoryItem[];
    isLoadingPersonalHistory: boolean;
    familyHistory: FamilyHistoryItem[];
    isLoadingFamilyHistory: boolean;
    allergies: AllergyItem[];
    isLoadingAllergies: boolean;
    medications: MedicationItem[];
    isLoadingMedications: boolean;
    patientHabits: PatientHabitsType | null;
    isLoadingPatientHabits: boolean;
    ailmentsCatalog: { id: string; nombre: string }[];
    medicationsCatalog: MedicationCatalogItem[];
    isLoadingAilmentsCatalog: boolean;
    isLoadingMedicationsCatalog: boolean;
    isSubmittingPersonal: boolean;
    isSubmittingFamily: boolean;
    isSubmittingAllergy: boolean;
    isSubmittingMedication: boolean;
    isSubmittingHabits: boolean;
    onCreatePersonalHistory: (userId: string, data: { padecimiento_id: string; nombre: string; comentarios: string }) => Promise<void>;
    onUpdatePersonalHistory: (userId: string, data: { id: number; padecimiento_id: string; nombre: string; comentarios: string }) => Promise<void>;
    onDeletePersonalHistory: (userId: string, itemId: number) => Promise<void>;
    onCreateFamilyHistory: (userId: string, data: { padecimiento_id: string; nombre: string; parentesco: string; comentarios: string }) => Promise<void>;
    onUpdateFamilyHistory: (userId: string, data: { id: number; padecimiento_id: string; nombre: string; parentesco: string; comentarios: string }) => Promise<void>;
    onDeleteFamilyHistory: (userId: string, itemId: number) => Promise<void>;
    onCreateAllergy: (userId: string, data: { alergeno: string; reaccion_descrita: string }) => Promise<void>;
    onUpdateAllergy: (userId: string, data: { id: number; alergeno: string; reaccion_descrita: string }) => Promise<void>;
    onDeleteAllergy: (userId: string, itemId: number) => Promise<void>;
    onCreateMedication: (userId: string, data: { medicamento_id?: string; nombre_medicamento: string; dosis: string; frecuencia: string; motivo: string; fecha_inicio?: string; fecha_fin?: string }) => Promise<void>;
    onUpdateMedication: (userId: string, data: { id: number; medicamento_id?: string; nombre_medicamento: string; dosis: string; frecuencia: string; motivo: string; fecha_inicio?: string; fecha_fin?: string }) => Promise<void>;
    onDeleteMedication: (userId: string, itemId: number) => Promise<void>;
    onUpdatePatientHabits: (userId: string, data: PatientHabitsType) => Promise<void>;
    onFetchAilmentsCatalog: () => Promise<void>;
    onFetchMedicationsCatalog: (search: string) => Promise<void>;
    onClinicalDataChange?: () => void;
    /** View-only mode: hides every add/edit/delete affordance, data stays visible. */
    readOnly?: boolean;
}

function AnamnesisSection({
    userId,
    personalHistory,
    isLoadingPersonalHistory,
    familyHistory,
    isLoadingFamilyHistory,
    allergies,
    isLoadingAllergies,
    medications,
    isLoadingMedications,
    patientHabits,
    isLoadingPatientHabits,
    ailmentsCatalog,
    medicationsCatalog,
    isLoadingAilmentsCatalog,
    isLoadingMedicationsCatalog,
    isSubmittingPersonal,
    isSubmittingFamily,
    isSubmittingAllergy,
    isSubmittingMedication,
    isSubmittingHabits,
    onCreatePersonalHistory,
    onUpdatePersonalHistory,
    onDeletePersonalHistory,
    onCreateFamilyHistory,
    onUpdateFamilyHistory,
    onDeleteFamilyHistory,
    onCreateAllergy,
    onUpdateAllergy,
    onDeleteAllergy,
    onCreateMedication,
    onUpdateMedication,
    onDeleteMedication,
    onUpdatePatientHabits,
    onFetchAilmentsCatalog,
    onFetchMedicationsCatalog,
    onClinicalDataChange,
    readOnly = false,
}: AnamnesisSectionProps) {
    const t = useTranslations('ClinicHistoryPage.anamnesis');
    const tHabits = useTranslations('ClinicHistoryPage.habits');
    // Help ids con el scope de la pantalla (patients.btn.anamnesis-add-allergy, clinic-history…).
    const helpScope = useHelpScope();
    const locale = useLocale();
    const { toast } = useToast();

    const getRelationshipLabel = (parentesco: string): string => {
        const relationshipMap: Record<string, string> = {
            'padre': t('dialogs.family.father'),
            'madre': t('dialogs.family.mother'),
            'abuelo_paterno': t('dialogs.family.paternalGrandfather'),
            'abuela_paterna': t('dialogs.family.paternalGrandmother'),
            'abuelo_materno': t('dialogs.family.maternalGrandfather'),
            'abuela_materna': t('dialogs.family.maternalGrandmother'),
            'hermano': t('dialogs.family.siblingBrother'),
            'hermana': t('dialogs.family.sister'),
            'tio': t('dialogs.family.uncle'),
            'tia': t('dialogs.family.aunt'),
            'primo': t('dialogs.family.cousin'),
            'hijo': t('dialogs.family.son'),
            'hija': t('dialogs.family.daughter'),
            'conyuge': t('dialogs.family.spouse'),
        };
        return relationshipMap[parentesco] || parentesco;
    };

    const formatDate = (dateString: string | null | undefined) => {
        if (!dateString) return '';
        try {
            const dateLocale = getDateFnsLocale(locale);
            const cleanDate = dateString.split('T')[0];
            const [y, m, d] = cleanDate.split('-');
            return format(new Date(Number(y), Number(m) - 1, Number(d)), 'd MMMM yyyy', { locale: dateLocale });
        } catch {
            return dateString;
        }
    };

    // Dialog states
    const [isPersonalDialogOpen, setIsPersonalDialogOpen] = React.useState(false);
    const [isFamilyDialogOpen, setIsFamilyDialogOpen] = React.useState(false);
    const [isAllergyDialogOpen, setIsAllergyDialogOpen] = React.useState(false);
    const [isMedicationDialogOpen, setIsMedicationDialogOpen] = React.useState(false);

    // Editing states
    const [editingPersonalItem, setEditingPersonalItem] = React.useState<PersonalHistoryItem | null>(null);
    const [editingFamilyItem, setEditingFamilyItem] = React.useState<FamilyHistoryItem | null>(null);
    const [editingAllergyItem, setEditingAllergyItem] = React.useState<AllergyItem | null>(null);
    const [editingMedicationItem, setEditingMedicationItem] = React.useState<MedicationItem | null>(null);

    // Deleting states
    const [deletingPersonalItem, setDeletingPersonalItem] = React.useState<PersonalHistoryItem | null>(null);
    const [deletingFamilyItem, setDeletingFamilyItem] = React.useState<FamilyHistoryItem | null>(null);
    const [deletingAllergyItem, setDeletingAllergyItem] = React.useState<AllergyItem | null>(null);
    const [deletingMedicationItem, setDeletingMedicationItem] = React.useState<MedicationItem | null>(null);

    // Habits editing state
    const [isHabitsEditing, setIsHabitsEditing] = React.useState(false);
    const [habitsFormData, setHabitsFormData] = React.useState<PatientHabitsType>({
        fuma: false,
        alcohol: false,
        drogas: false,
        cafe: false,
        otros: '',
        comentarios: '',
        tabaquismo: '',
        alcoholismo: '',
        bruxismo: '',
    });

    // Form states
    const [personalAilmentName, setPersonalAilmentName] = React.useState('');
    const [personalComentarios, setPersonalComentarios] = React.useState('');
    const [familyAilmentName, setFamilyAilmentName] = React.useState('');
    const [familyParentesco, setFamilyParentesco] = React.useState('');
    const [familyComentarios, setFamilyComentarios] = React.useState('');
    const [allergyAlergeno, setAllergyAlergeno] = React.useState('');
    const [allergyReaccion, setAllergyReaccion] = React.useState('');
    const [medicationSearchTerm, setMedicationSearchTerm] = React.useState('');
    const [selectedMedication, setSelectedMedication] = React.useState<MedicationCatalogItem | null>(null);
    const [medicationDosis, setMedicationDosis] = React.useState('');
    const [medicationFrecuencia, setMedicationFrecuencia] = React.useState('');
    const [medicationMotivo, setMedicationMotivo] = React.useState('');
    const [medicationFechaInicio, setMedicationFechaInicio] = React.useState('');
    const [medicationFechaFin, setMedicationFechaFin] = React.useState('');

    // Combobox states
    const [isPersonalComboboxOpen, setIsPersonalComboboxOpen] = React.useState(false);
    const [isFamilyComboboxOpen, setIsFamilyComboboxOpen] = React.useState(false);
    const [isMedicationComboboxOpen, setIsMedicationComboboxOpen] = React.useState(false);

    // Inline catalog creation (ailments / medications)
    const [personalAilmentSearch, setPersonalAilmentSearch] = React.useState('');
    const [familyAilmentSearch, setFamilyAilmentSearch] = React.useState('');
    const [isCreatingAilment, setIsCreatingAilment] = React.useState(false);
    const [isCreatingMedication, setIsCreatingMedication] = React.useState(false);
    // After creating a medication we refetch the catalog; this remembers the name
    // to auto-select once it appears in the refreshed list.
    const [pendingMedicationName, setPendingMedicationName] = React.useState<string | null>(null);

    React.useEffect(() => {
        if (!pendingMedicationName) return;
        const match = medicationsCatalog.find((m) => m.nombre_generico.toLowerCase() === pendingMedicationName.toLowerCase());
        if (match) {
            setSelectedMedication(match);
            setMedicationSearchTerm(match.nombre_generico);
            setPendingMedicationName(null);
        }
    }, [medicationsCatalog, pendingMedicationName]);

    const handleCreateAilment = async (term: string, target: 'personal' | 'family') => {
        const nombre = term.trim();
        if (!nombre) return;
        setIsCreatingAilment(true);
        try {
            await api.post(API_ROUTES.CLINIC_CATALOG.AILMENTS_UPSERT, { nombre, categoria: '', nivel_alerta: 0 });
            await onFetchAilmentsCatalog();
            if (target === 'personal') {
                setPersonalAilmentName(nombre);
                setIsPersonalComboboxOpen(false);
            } else {
                setFamilyAilmentName(nombre);
                setIsFamilyComboboxOpen(false);
            }
            toast({ title: t('toast.success') });
        } catch {
            toast({ title: t('toast.error'), variant: 'destructive' });
        } finally {
            setIsCreatingAilment(false);
        }
    };

    const handleCreateMedication = async (term: string) => {
        const nombre = term.trim();
        if (!nombre) return;
        setIsCreatingMedication(true);
        try {
            await api.post(API_ROUTES.CLINIC_CATALOG.MEDICATIONS_UPSERT, { nombre_generico: nombre, nombre_comercial: '' });
            setPendingMedicationName(nombre);
            await onFetchMedicationsCatalog(nombre);
            setIsMedicationComboboxOpen(false);
            toast({ title: t('toast.success') });
        } catch {
            toast({ title: t('toast.error'), variant: 'destructive' });
        } finally {
            setIsCreatingMedication(false);
        }
    };

    // Load catalog when dialog opens
    React.useEffect(() => {
        if (isPersonalDialogOpen || isFamilyDialogOpen) {
            onFetchAilmentsCatalog();
        }
    }, [isPersonalDialogOpen, isFamilyDialogOpen, onFetchAilmentsCatalog]);

    React.useEffect(() => {
        if (isMedicationDialogOpen && medicationSearchTerm.length >= 0) {
            const timer = setTimeout(() => {
                onFetchMedicationsCatalog(medicationSearchTerm);
            }, 300);
            return () => clearTimeout(timer);
        }
    }, [isMedicationDialogOpen, medicationSearchTerm, onFetchMedicationsCatalog]);

    // Load editing data when dialog opens
    React.useEffect(() => {
        if (isPersonalDialogOpen) {
            if (editingPersonalItem) {
                setPersonalAilmentName(editingPersonalItem.padecimiento_id || editingPersonalItem.nombre);
                setPersonalComentarios(editingPersonalItem.comentarios);
            } else {
                setPersonalAilmentName('');
                setPersonalComentarios('');
            }
            setPersonalAilmentSearch('');
        }
    }, [isPersonalDialogOpen, editingPersonalItem]);

    React.useEffect(() => {
        if (isFamilyDialogOpen) {
            if (editingFamilyItem) {
                setFamilyAilmentName(editingFamilyItem.padecimiento_id || editingFamilyItem.nombre);
                setFamilyParentesco(editingFamilyItem.parentesco);
                setFamilyComentarios(editingFamilyItem.comentarios);
            } else {
                setFamilyAilmentName('');
                setFamilyParentesco('');
                setFamilyComentarios('');
            }
            setFamilyAilmentSearch('');
        }
    }, [isFamilyDialogOpen, editingFamilyItem]);

    React.useEffect(() => {
        if (isAllergyDialogOpen) {
            if (editingAllergyItem) {
                setAllergyAlergeno(editingAllergyItem.alergeno);
                setAllergyReaccion(editingAllergyItem.reaccion_descrita);
            } else {
                setAllergyAlergeno('');
                setAllergyReaccion('');
            }
        }
    }, [isAllergyDialogOpen, editingAllergyItem]);

    React.useEffect(() => {
        if (isMedicationDialogOpen) {
            if (editingMedicationItem) {
                setSelectedMedication(editingMedicationItem.medicamento_id ? { id: editingMedicationItem.medicamento_id, nombre_generico: editingMedicationItem.nombre_medicamento } : null);
                setMedicationDosis(editingMedicationItem.dosis);
                setMedicationFrecuencia(editingMedicationItem.frecuencia);
                setMedicationMotivo(editingMedicationItem.motivo);
                setMedicationFechaInicio(editingMedicationItem.fecha_inicio ? editingMedicationItem.fecha_inicio.split('T')[0] : '');
                setMedicationFechaFin(editingMedicationItem.fecha_fin ? editingMedicationItem.fecha_fin.split('T')[0] : '');
            } else {
                setSelectedMedication(null);
                setMedicationDosis('');
                setMedicationFrecuencia('');
                setMedicationMotivo('');
                setMedicationFechaInicio('');
                setMedicationFechaFin('');
            }
        }
    }, [isMedicationDialogOpen, editingMedicationItem]);

    // Load habits
    React.useEffect(() => {
        if (patientHabits) {
            setHabitsFormData({
                id: patientHabits.id,
                fuma: Boolean(patientHabits.fuma),
                alcohol: Boolean(patientHabits.alcohol),
                drogas: Boolean(patientHabits.drogas),
                cafe: Boolean(patientHabits.cafe),
                otros: patientHabits.otros || '',
                comentarios: patientHabits.comentarios || '',
                tabaquismo: patientHabits.tabaquismo || '',
                alcoholismo: patientHabits.alcoholismo || '',
                bruxismo: patientHabits.bruxismo || '',
            });
        }
    }, [patientHabits]);

    // Handlers
    const handleOpenPersonalDialog = (item?: PersonalHistoryItem) => {
        setEditingPersonalItem(item || null);
        setIsPersonalDialogOpen(true);
    };

    const handleOpenFamilyDialog = (item?: FamilyHistoryItem) => {
        setEditingFamilyItem(item || null);
        setIsFamilyDialogOpen(true);
    };

    const handleOpenAllergyDialog = (item?: AllergyItem) => {
        setEditingAllergyItem(item || null);
        setIsAllergyDialogOpen(true);
    };

    const handleOpenMedicationDialog = (item?: MedicationItem) => {
        setEditingMedicationItem(item || null);
        setIsMedicationDialogOpen(true);
    };

    const handleSubmitPersonal = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            if (editingPersonalItem?.id) {
                await onUpdatePersonalHistory(userId, {
                    id: editingPersonalItem.id,
                    padecimiento_id: personalAilmentName,
                    nombre: personalAilmentName,
                    comentarios: personalComentarios,
                });
            } else {
                await onCreatePersonalHistory(userId, {
                    padecimiento_id: personalAilmentName,
                    nombre: personalAilmentName,
                    comentarios: personalComentarios,
                });
            }
            toast({ title: t('toast.success') });
            setIsPersonalDialogOpen(false);
            onClinicalDataChange?.();
        } catch (error) {
            toast({ title: t('toast.error'), variant: 'destructive' });
        }
    };

    const handleDeletePersonal = (item: PersonalHistoryItem) => {
        setDeletingPersonalItem(item);
    };

    const confirmDeletePersonal = async () => {
        if (!deletingPersonalItem?.id) return;
        try {
            await onDeletePersonalHistory(userId, deletingPersonalItem.id);
            toast({ title: t('toast.deleteSuccess') });
            onClinicalDataChange?.();
        } catch (error) {
            toast({ title: t('toast.error'), variant: 'destructive' });
        } finally {
            setDeletingPersonalItem(null);
        }
    };

    const handleSubmitFamily = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            if (editingFamilyItem?.id) {
                await onUpdateFamilyHistory(userId, {
                    id: editingFamilyItem.id,
                    padecimiento_id: familyAilmentName,
                    nombre: familyAilmentName,
                    parentesco: familyParentesco,
                    comentarios: familyComentarios,
                });
            } else {
                await onCreateFamilyHistory(userId, {
                    padecimiento_id: familyAilmentName,
                    nombre: familyAilmentName,
                    parentesco: familyParentesco,
                    comentarios: familyComentarios,
                });
            }
            toast({ title: t('toast.success') });
            setIsFamilyDialogOpen(false);
            onClinicalDataChange?.();
        } catch (error) {
            toast({ title: t('toast.error'), variant: 'destructive' });
        }
    };

    const handleDeleteFamily = (item: FamilyHistoryItem) => {
        setDeletingFamilyItem(item);
    };

    const confirmDeleteFamily = async () => {
        if (!deletingFamilyItem?.id) return;
        try {
            await onDeleteFamilyHistory(userId, deletingFamilyItem.id);
            toast({ title: t('toast.deleteSuccess') });
            onClinicalDataChange?.();
        } catch (error) {
            toast({ title: t('toast.error'), variant: 'destructive' });
        } finally {
            setDeletingFamilyItem(null);
        }
    };

    const handleSubmitAllergy = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            if (editingAllergyItem?.id) {
                await onUpdateAllergy(userId, {
                    id: editingAllergyItem.id,
                    alergeno: allergyAlergeno,
                    reaccion_descrita: allergyReaccion,
                });
            } else {
                await onCreateAllergy(userId, {
                    alergeno: allergyAlergeno,
                    reaccion_descrita: allergyReaccion,
                });
            }
            toast({ title: t('toast.success') });
            setIsAllergyDialogOpen(false);
            onClinicalDataChange?.();
        } catch (error) {
            toast({ title: t('toast.error'), variant: 'destructive' });
        }
    };

    const handleDeleteAllergy = (item: AllergyItem) => {
        setDeletingAllergyItem(item);
    };

    const confirmDeleteAllergy = async () => {
        if (!deletingAllergyItem?.id) return;
        try {
            await onDeleteAllergy(userId, deletingAllergyItem.id);
            toast({ title: t('toast.deleteSuccess') });
            onClinicalDataChange?.();
        } catch (error) {
            toast({ title: t('toast.error'), variant: 'destructive' });
        } finally {
            setDeletingAllergyItem(null);
        }
    };

    const handleSubmitMedication = async (e: React.FormEvent) => {
        e.preventDefault();

        if (medicationFechaInicio && medicationFechaFin) {
            const startDate = parseISO(medicationFechaInicio);
            const endDate = parseISO(medicationFechaFin);

            if (isValid(startDate) && isValid(endDate) && isBefore(endDate, startDate)) {
                toast({
                    title: t('toast.error'),
                    description: t('dialogs.medication.endDateBeforeStartDate'),
                    variant: 'destructive'
                });
                return;
            }
        }

        try {
            if (editingMedicationItem?.id) {
                await onUpdateMedication(userId, {
                    id: editingMedicationItem.id,
                    medicamento_id: selectedMedication?.id,
                    nombre_medicamento: selectedMedication?.nombre_generico || medicationSearchTerm,
                    dosis: medicationDosis,
                    frecuencia: medicationFrecuencia,
                    motivo: medicationMotivo,
                    fecha_inicio: medicationFechaInicio || undefined,
                    fecha_fin: medicationFechaFin || undefined,
                });
            } else {
                await onCreateMedication(userId, {
                    medicamento_id: selectedMedication?.id,
                    nombre_medicamento: selectedMedication?.nombre_generico || medicationSearchTerm,
                    dosis: medicationDosis,
                    frecuencia: medicationFrecuencia,
                    motivo: medicationMotivo,
                    fecha_inicio: medicationFechaInicio || undefined,
                    fecha_fin: medicationFechaFin || undefined,
                });
            }
            toast({ title: t('toast.success') });
            setIsMedicationDialogOpen(false);
            onClinicalDataChange?.();
        } catch (error) {
            toast({ title: t('toast.error'), variant: 'destructive' });
        }
    };

    const handleDeleteMedication = (item: MedicationItem) => {
        setDeletingMedicationItem(item);
    };

    const confirmDeleteMedication = async () => {
        if (!deletingMedicationItem?.id) return;
        try {
            await onDeleteMedication(userId, deletingMedicationItem.id);
            toast({ title: t('toast.deleteSuccess') });
            onClinicalDataChange?.();
        } catch (error) {
            toast({ title: t('toast.error'), variant: 'destructive' });
        } finally {
            setDeletingMedicationItem(null);
        }
    };

    const handleSaveHabits = async () => {
        try {
            await onUpdatePatientHabits(userId, habitsFormData);
            toast({ title: tHabits('toast.success'), description: tHabits('toast.saveSuccess') });
            setIsHabitsEditing(false);
        } catch (error) {
            toast({ title: tHabits('toast.error'), variant: 'destructive' });
        }
    };

    const handleHabitsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setHabitsFormData(prev => ({ ...prev, [name]: value }));
    };

    const isLoading = isLoadingPersonalHistory || isLoadingFamilyHistory || isLoadingAllergies ||
        isLoadingMedications || isLoadingPatientHabits;

    if (isLoading) {
        return (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Skeleton className="h-40 w-full" />
                <Skeleton className="h-40 w-full" />
                <Skeleton className="h-40 w-full" />
                <Skeleton className="h-40 w-full" />
                <Skeleton className="h-40 w-full md:col-span-2" />
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Personal History */}
            <div data-help-id={composeHelpId(helpScope, 'section', 'anamnesis-personal')} className="bg-card text-card-foreground rounded-xl shadow-sm p-6 border-0">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center">
                        <User className="w-5 h-5 text-primary mr-2" />
                        <h3 className="text-base font-semibold text-card-foreground">{t('personalTitle')}</h3>
                    </div>
                    {!readOnly && (
                        <Button data-help-id={composeHelpId(helpScope, 'btn', 'anamnesis-add-personal')} variant="default" size="icon" onClick={() => handleOpenPersonalDialog()}>
                            <Plus className="h-4 w-4" />
                        </Button>
                    )}
                </div>
                <div className="space-y-3">
                    {personalHistory.length > 0 ? (
                        personalHistory.map((item, idx) => (
                            <div key={idx} className="border-l-4 border-blue-300 dark:border-blue-700 pl-4 py-2 flex justify-between items-center">
                                <div>
                                    <div className="text-sm font-semibold text-foreground">{item.nombre}</div>
                                    {item.comentarios && <div className="text-sm text-muted-foreground">{item.comentarios}</div>}
                                </div>
                                {!readOnly && (
                                    <div className="flex items-center space-x-1">
                                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenPersonalDialog(item)}>
                                            <Edit3 className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => handleDeletePersonal(item)}>
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ))
                    ) : (
                        <p className="text-sm text-muted-foreground">{t('noData.personal')}</p>
                    )}
                </div>
            </div>

            {/* Medications */}
            <div data-help-id={composeHelpId(helpScope, 'section', 'anamnesis-medications')} className="bg-card text-card-foreground rounded-xl shadow-sm p-6 border-0">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center">
                        <Pill className="w-5 h-5 text-green-500 mr-2" />
                        <h3 className="text-base font-semibold text-card-foreground">{t('medicationsTitle')}</h3>
                    </div>
                    {!readOnly && (
                        <Button data-help-id={composeHelpId(helpScope, 'btn', 'anamnesis-add-medication')} variant="default" size="icon" onClick={() => handleOpenMedicationDialog()}>
                            <Plus className="h-4 w-4" />
                        </Button>
                    )}
                </div>
                <div className="space-y-3">
                    {medications.length > 0 ? (
                        medications.map((item, idx) => (
                            <div key={idx} className="border-l-4 border-green-300 dark:border-green-700 pl-4 py-2 flex justify-between items-center">
                                <div className="flex-1">
                                    <div className="text-sm font-semibold text-foreground">{item.nombre_medicamento}</div>
                                    <div className="text-sm text-muted-foreground">
                                        {item.dosis} - {item.frecuencia}
                                    </div>
                                    {(item.fecha_inicio || item.fecha_fin) && (
                                        <div className="text-sm text-muted-foreground">
                                            {item.fecha_inicio && `${t('noData.dateFrom')}: ${formatDate(item.fecha_inicio)}`}
                                            {item.fecha_inicio && item.fecha_fin && ' - '}
                                            {item.fecha_fin && `${t('noData.dateTo')}: ${formatDate(item.fecha_fin)}`}
                                        </div>
                                    )}
                                    {item.motivo && <div className="text-sm text-muted-foreground">{item.motivo}</div>}
                                </div>
                                {!readOnly && (
                                    <div className="flex items-center space-x-1">
                                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenMedicationDialog(item)}>
                                            <Edit3 className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => handleDeleteMedication(item)}>
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ))
                    ) : (
                        <p className="text-sm text-muted-foreground">{t('noData.medications')}</p>
                    )}
                </div>
            </div>

            {/* Family History */}
            <div data-help-id={composeHelpId(helpScope, 'section', 'anamnesis-family')} className="bg-card text-card-foreground rounded-xl shadow-sm p-6 border-0">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center">
                        <Heart className="w-5 h-5 text-red-500 mr-2" />
                        <h3 className="text-base font-semibold text-card-foreground">{t('familyTitle')}</h3>
                    </div>
                    {!readOnly && (
                        <Button data-help-id={composeHelpId(helpScope, 'btn', 'anamnesis-add-family')} variant="default" size="icon" onClick={() => handleOpenFamilyDialog()}>
                            <Plus className="h-4 w-4" />
                        </Button>
                    )}
                </div>
                <div className="space-y-3">
                    {familyHistory.length > 0 ? (
                        familyHistory.map((item, idx) => (
                            <div key={idx} className="border-l-4 border-red-300 dark:border-red-700 pl-4 py-2 flex justify-between items-center">
                                <div>
                                    <div className="text-sm font-semibold text-foreground">{item.nombre}</div>
                                    <div className="text-sm text-muted-foreground">{t('relative')}: {getRelationshipLabel(item.parentesco)}</div>
                                    {item.comentarios && <div className="text-sm text-muted-foreground">{item.comentarios}</div>}
                                </div>
                                {!readOnly && (
                                    <div className="flex items-center space-x-1">
                                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenFamilyDialog(item)}>
                                            <Edit3 className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => handleDeleteFamily(item)}>
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ))
                    ) : (
                        <p className="text-sm text-muted-foreground">{t('noData.family')}</p>
                    )}
                </div>
            </div>

            {/* Allergies */}
            <div data-help-id={composeHelpId(helpScope, 'section', 'anamnesis-allergies')} className="bg-card text-card-foreground rounded-xl shadow-sm p-6 border-0">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center">
                        <AlertTriangle className="w-5 h-5 text-yellow-500 mr-2" />
                        <h3 className="text-base font-semibold text-card-foreground">{t('allergiesTitle')}</h3>
                    </div>
                    {!readOnly && (
                        <Button data-help-id={composeHelpId(helpScope, 'btn', 'anamnesis-add-allergy')} variant="default" size="icon" onClick={() => handleOpenAllergyDialog()}>
                            <Plus className="h-4 w-4" />
                        </Button>
                    )}
                </div>
                <div className="space-y-3">
                    {allergies.length > 0 ? (
                        allergies.map((item, idx) => (
                            <div key={idx} className="bg-destructive/10 border border-destructive/20 rounded-lg p-3 flex justify-between items-center">
                                <div>
                                    <div className="text-sm font-semibold text-destructive">{item.alergeno}</div>
                                    {item.reaccion_descrita && <div className="text-sm text-destructive/80">{item.reaccion_descrita}</div>}
                                </div>
                                {!readOnly && (
                                    <div className="flex items-center space-x-1">
                                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenAllergyDialog(item)}>
                                            <Edit3 className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => handleDeleteAllergy(item)}>
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ))
                    ) : (
                        <p className="text-sm text-muted-foreground">{t('noData.allergies')}</p>
                    )}
                </div>
            </div>

            {/* Habits - Full Width */}
            <Card data-help-id={composeHelpId(helpScope, 'section', 'anamnesis-habits')} className="md:col-span-2 shadow-sm border">
                <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center">
                            <Wind className="w-5 h-5 text-purple-500 mr-2" />
                            <CardTitle className="text-base font-semibold">{tHabits('title')}</CardTitle>
                        </div>
                        {!readOnly && (
                            <Button variant="ghost" size="icon" onClick={() => setIsHabitsEditing(!isHabitsEditing)}>
                                <Edit3 className="h-4 w-4" />
                            </Button>
                        )}
                    </div>
                </CardHeader>
                <CardContent>
                    {isLoadingPatientHabits ? (
                        <p className="text-sm text-muted-foreground">Loading...</p>
                    ) : isHabitsEditing ? (
                        <div className="space-y-4">
                            <div>
                                <Label htmlFor="tabaquismo">{tHabits('smoking')}</Label>
                                <Input
                                    id="tabaquismo"
                                    name="tabaquismo"
                                    value={habitsFormData.tabaquismo || ''}
                                    onChange={handleHabitsChange}
                                    placeholder={tHabits('smokingPlaceholder')}
                                />
                            </div>
                            <div>
                                <Label htmlFor="alcoholismo">{tHabits('alcohol')}</Label>
                                <Input
                                    id="alcoholismo"
                                    name="alcoholismo"
                                    value={habitsFormData.alcoholismo || ''}
                                    onChange={handleHabitsChange}
                                    placeholder={tHabits('alcoholPlaceholder')}
                                />
                            </div>
                            <div>
                                <Label htmlFor="bruxismo">{tHabits('bruxism')}</Label>
                                <Input
                                    id="bruxismo"
                                    name="bruxismo"
                                    value={habitsFormData.bruxismo || ''}
                                    onChange={handleHabitsChange}
                                    placeholder={tHabits('bruxismPlaceholder')}
                                />
                            </div>
                            <div className="flex justify-end gap-2">
                                <Button variant="outline" onClick={() => setIsHabitsEditing(false)}>{tHabits('cancel')}</Button>
                                <Button onClick={handleSaveHabits} disabled={isSubmittingHabits}>
                                    {isSubmittingHabits && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    {tHabits('save')}
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex items-start gap-4">
                                <Wind className="w-5 h-5 text-muted-foreground mt-1" />
                                <div>
                                    <h4 className="text-sm font-semibold">{tHabits('smoking')}</h4>
                                    <p className="text-sm text-foreground/80">{habitsFormData.tabaquismo || tHabits('noData')}</p>
                                </div>
                            </div>
                            <div className="flex items-start gap-4">
                                <GlassWater className="w-5 h-5 text-muted-foreground mt-1" />
                                <div>
                                    <h4 className="text-sm font-semibold">{tHabits('alcohol')}</h4>
                                    <p className="text-sm text-foreground/80">{habitsFormData.alcoholismo || tHabits('noData')}</p>
                                </div>
                            </div>
                            <div className="flex items-start gap-4">
                                <Smile className="w-5 h-5 text-muted-foreground mt-1" />
                                <div>
                                    <h4 className="text-sm font-semibold">{tHabits('bruxism')}</h4>
                                    <p className="text-sm text-foreground/80">{habitsFormData.bruxismo || tHabits('noData')}</p>
                                </div>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Personal History Dialog */}
            <Dialog open={isPersonalDialogOpen} onOpenChange={setIsPersonalDialogOpen}>
                <DialogContent maxWidth="md">
                    <DialogHeader>
                        <DialogTitle>{editingPersonalItem ? t('dialogs.personal.editTitle') : t('dialogs.personal.addTitle')}</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleSubmitPersonal}>
                        <DialogBody className="space-y-6 px-6 py-6">
                            <div className="space-y-2">
                                <Label className="text-sm font-semibold">{t('dialogs.ailment')}</Label>
                                <Popover open={isPersonalComboboxOpen} onOpenChange={setIsPersonalComboboxOpen}>
                                    <PopoverTrigger asChild>
                                        <Button variant="outline" role="combobox" className="w-full justify-between h-10 border-input hover:bg-accent hover:text-accent-foreground">
                                            {personalAilmentName || t('dialogs.selectAilment')}
                                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-full p-0" style={{ width: 'var(--radix-popover-trigger-width)' }}>
                                        <Command>
                                            <CommandInput
                                                placeholder={t('dialogs.searchAilment')}
                                                className="h-9"
                                                value={personalAilmentSearch}
                                                onValueChange={setPersonalAilmentSearch}
                                            />
                                            <CommandList>
                                                <CommandEmpty>{t('dialogs.noAilmentFound')}</CommandEmpty>
                                                <CommandGroup>
                                                    {ailmentsCatalog.map((ailment) => (
                                                        <CommandItem
                                                            key={ailment.id}
                                                            value={ailment.nombre}
                                                            onSelect={(value) => {
                                                                setPersonalAilmentName(value);
                                                                setIsPersonalComboboxOpen(false);
                                                            }}
                                                        >
                                                            <Check className={cn("mr-2 h-4 w-4", personalAilmentName === ailment.nombre ? "opacity-100" : "opacity-0")} />
                                                            {ailment.nombre}
                                                        </CommandItem>
                                                    ))}
                                                </CommandGroup>
                                                {personalAilmentSearch.trim() && !ailmentsCatalog.some((a) => a.nombre.toLowerCase() === personalAilmentSearch.trim().toLowerCase()) && (
                                                    <CatalogCreateRow
                                                        label={t('dialogs.createAilment', { name: personalAilmentSearch.trim() })}
                                                        isCreating={isCreatingAilment}
                                                        onCreate={() => handleCreateAilment(personalAilmentSearch, 'personal')}
                                                    />
                                                )}
                                            </CommandList>
                                        </Command>
                                    </PopoverContent>
                                </Popover>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-sm font-semibold">{t('dialogs.comments')}</Label>
                                <Textarea
                                    value={personalComentarios}
                                    onChange={(e) => setPersonalComentarios(e.target.value)}
                                    placeholder={t('dialogs.commentsPlaceholder')}
                                    className="min-h-[120px] resize-none"
                                />
                            </div>
                        </DialogBody>
                        <DialogFooter className="px-6 py-4 border-t gap-2">
                            <Button type="button" variant="outline" onClick={() => setIsPersonalDialogOpen(false)}>
                                {t('dialogs.cancel')}
                            </Button>
                            <Button type="submit" disabled={isSubmittingPersonal} className="px-8">
                                {isSubmittingPersonal && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                {t('dialogs.save')}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Family History Dialog */}
            <Dialog open={isFamilyDialogOpen} onOpenChange={setIsFamilyDialogOpen}>
                <DialogContent maxWidth="md">
                    <DialogHeader>
                        <DialogTitle>{editingFamilyItem ? t('dialogs.family.editTitle') : t('dialogs.family.addTitle')}</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleSubmitFamily}>
                        <DialogBody className="space-y-6 px-6 py-6">
                            <div className="space-y-2">
                                <Label className="text-sm font-semibold">{t('dialogs.ailment')}</Label>
                                <Popover open={isFamilyComboboxOpen} onOpenChange={setIsFamilyComboboxOpen}>
                                    <PopoverTrigger asChild>
                                        <Button variant="outline" role="combobox" className="w-full justify-between h-10 border-input">
                                            {familyAilmentName || t('dialogs.selectAilment')}
                                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-full p-0" style={{ width: 'var(--radix-popover-trigger-width)' }}>
                                        <Command>
                                            <CommandInput
                                                placeholder={t('dialogs.searchAilment')}
                                                className="h-9"
                                                value={familyAilmentSearch}
                                                onValueChange={setFamilyAilmentSearch}
                                            />
                                            <CommandList>
                                                <CommandEmpty>{t('dialogs.noAilmentFound')}</CommandEmpty>
                                                <CommandGroup>
                                                    {ailmentsCatalog.map((ailment) => (
                                                        <CommandItem
                                                            key={ailment.id}
                                                            value={ailment.nombre}
                                                            onSelect={(value) => {
                                                                setFamilyAilmentName(value);
                                                                setIsFamilyComboboxOpen(false);
                                                            }}
                                                        >
                                                            <Check className={cn("mr-2 h-4 w-4", familyAilmentName === ailment.nombre ? "opacity-100" : "opacity-0")} />
                                                            {ailment.nombre}
                                                        </CommandItem>
                                                    ))}
                                                </CommandGroup>
                                                {familyAilmentSearch.trim() && !ailmentsCatalog.some((a) => a.nombre.toLowerCase() === familyAilmentSearch.trim().toLowerCase()) && (
                                                    <CatalogCreateRow
                                                        label={t('dialogs.createAilment', { name: familyAilmentSearch.trim() })}
                                                        isCreating={isCreatingAilment}
                                                        onCreate={() => handleCreateAilment(familyAilmentSearch, 'family')}
                                                    />
                                                )}
                                            </CommandList>
                                        </Command>
                                    </PopoverContent>
                                </Popover>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-sm font-semibold">{t('dialogs.family.relationship')}</Label>
                                <Select value={familyParentesco} onValueChange={setFamilyParentesco}>
                                    <SelectTrigger className="h-10">
                                        <SelectValue placeholder={t('dialogs.family.selectRelationship')} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="padre">{t('dialogs.family.father')}</SelectItem>
                                        <SelectItem value="madre">{t('dialogs.family.mother')}</SelectItem>
                                        <SelectItem value="abuelo_paterno">{t('dialogs.family.paternalGrandfather')}</SelectItem>
                                        <SelectItem value="abuela_paterna">{t('dialogs.family.paternalGrandmother')}</SelectItem>
                                        <SelectItem value="abuelo_materno">{t('dialogs.family.maternalGrandfather')}</SelectItem>
                                        <SelectItem value="abuela_materna">{t('dialogs.family.maternalGrandmother')}</SelectItem>
                                        <SelectItem value="hermano">{t('dialogs.family.siblingBrother')}</SelectItem>
                                        <SelectItem value="hermana">{t('dialogs.family.sister')}</SelectItem>
                                        <SelectItem value="tio">{t('dialogs.family.uncle')}</SelectItem>
                                        <SelectItem value="tia">{t('dialogs.family.aunt')}</SelectItem>
                                        <SelectItem value="primo">{t('dialogs.family.cousin')}</SelectItem>
                                        <SelectItem value="hijo">{t('dialogs.family.son')}</SelectItem>
                                        <SelectItem value="hija">{t('dialogs.family.daughter')}</SelectItem>
                                        <SelectItem value="conyuge">{t('dialogs.family.spouse')}</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-sm font-semibold">{t('dialogs.comments')}</Label>
                                <Textarea
                                    value={familyComentarios}
                                    onChange={(e) => setFamilyComentarios(e.target.value)}
                                    placeholder={t('dialogs.commentsPlaceholder')}
                                    className="min-h-[120px] resize-none"
                                />
                            </div>
                        </DialogBody>
                        <DialogFooter className="px-6 py-4 border-t gap-2">
                            <Button type="button" variant="outline" onClick={() => setIsFamilyDialogOpen(false)}>
                                {t('dialogs.cancel')}
                            </Button>
                            <Button type="submit" disabled={isSubmittingFamily} className="px-8">
                                {isSubmittingFamily && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                {t('dialogs.save')}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Allergy Dialog */}
            <Dialog open={isAllergyDialogOpen} onOpenChange={setIsAllergyDialogOpen}>
                <DialogContent maxWidth="md">
                    <DialogHeader>
                        <DialogTitle>{editingAllergyItem ? t('dialogs.allergy.editTitle') : t('dialogs.allergy.addTitle')}</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleSubmitAllergy}>
                        <DialogBody className="space-y-6 px-6 py-6">
                            <div className="space-y-2">
                                <Label className="text-sm font-semibold">{t('dialogs.allergy.allergen')}</Label>
                                <Input
                                    value={allergyAlergeno}
                                    onChange={(e) => setAllergyAlergeno(e.target.value)}
                                    placeholder={t('dialogs.allergy.allergenPlaceholder')}
                                    className="h-10"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-sm font-semibold">{t('dialogs.allergy.reaction')}</Label>
                                <Textarea
                                    value={allergyReaccion}
                                    onChange={(e) => setAllergyReaccion(e.target.value)}
                                    placeholder={t('dialogs.allergy.reactionPlaceholder')}
                                    className="min-h-[120px] resize-none"
                                />
                            </div>
                        </DialogBody>
                        <DialogFooter className="px-6 py-4 border-t gap-2">
                            <Button type="button" variant="outline" onClick={() => setIsAllergyDialogOpen(false)}>
                                {t('dialogs.cancel')}
                            </Button>
                            <Button type="submit" disabled={isSubmittingAllergy} className="px-8">
                                {isSubmittingAllergy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                {t('dialogs.save')}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Medication Dialog */}
            <Dialog open={isMedicationDialogOpen} onOpenChange={setIsMedicationDialogOpen}>
                <DialogContent maxWidth="lg">
                    <DialogHeader>
                        <DialogTitle>{editingMedicationItem ? t('dialogs.medication.editTitle') : t('dialogs.medication.addTitle')}</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleSubmitMedication}>
                        <DialogBody className="space-y-6 px-6 py-6">
                            <div className="space-y-2">
                                <Label className="text-sm font-semibold">{t('dialogs.medication.name')}</Label>
                                <Popover open={isMedicationComboboxOpen} onOpenChange={setIsMedicationComboboxOpen}>
                                    <PopoverTrigger asChild>
                                        <Button variant="outline" role="combobox" className="w-full justify-between h-10 border-input">
                                            {selectedMedication?.nombre_generico || medicationSearchTerm || t('dialogs.medication.selectMedication')}
                                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-full p-0" style={{ width: 'var(--radix-popover-trigger-width)' }}>
                                        <Command>
                                            <CommandInput
                                                placeholder={t('dialogs.medication.searchMedication')}
                                                value={medicationSearchTerm}
                                                onValueChange={setMedicationSearchTerm}
                                                className="h-9"
                                            />
                                            <CommandList>
                                                <CommandEmpty>{t('dialogs.medication.noMedicationFound')}</CommandEmpty>
                                                <CommandGroup>
                                                    {medicationsCatalog.map((med) => (
                                                        <CommandItem
                                                            key={med.id}
                                                            value={med.nombre_generico}
                                                            onSelect={(value) => {
                                                                setSelectedMedication(med);
                                                                setMedicationSearchTerm(value);
                                                                setIsMedicationComboboxOpen(false);
                                                            }}
                                                        >
                                                            <Check className={cn("mr-2 h-4 w-4", selectedMedication?.nombre_generico === med.nombre_generico ? "opacity-100" : "opacity-0")} />
                                                            {med.nombre_generico}
                                                            {med.nombre_comercial && <span className="text-muted-foreground ml-1 text-xs">({med.nombre_comercial})</span>}
                                                        </CommandItem>
                                                    ))}
                                                </CommandGroup>
                                                {medicationSearchTerm.trim() && !medicationsCatalog.some((m) => m.nombre_generico.toLowerCase() === medicationSearchTerm.trim().toLowerCase()) && (
                                                    <CatalogCreateRow
                                                        label={t('dialogs.medication.createMedication', { name: medicationSearchTerm.trim() })}
                                                        isCreating={isCreatingMedication}
                                                        onCreate={() => handleCreateMedication(medicationSearchTerm)}
                                                    />
                                                )}
                                            </CommandList>
                                        </Command>
                                    </PopoverContent>
                                </Popover>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('dialogs.medication.dose')}</Label>
                                    <Input
                                        value={medicationDosis}
                                        onChange={(e) => setMedicationDosis(e.target.value)}
                                        placeholder={t('dialogs.medication.dosePlaceholder')}
                                        className="h-10"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('dialogs.medication.frequency')}</Label>
                                    <Input
                                        value={medicationFrecuencia}
                                        onChange={(e) => setMedicationFrecuencia(e.target.value)}
                                        placeholder={t('dialogs.medication.frequencyPlaceholder')}
                                        className="h-10"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('dialogs.medication.startDate')}</Label>
                                    <DatePickerInput
                                        value={medicationFechaInicio}
                                        onChange={(value) => setMedicationFechaInicio(value || '')}
                                        placeholder={t('dialogs.medication.startDatePlaceholder')}
                                        className="h-10"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('dialogs.medication.endDate')}</Label>
                                    <DatePickerInput
                                        value={medicationFechaFin}
                                        onChange={(value) => setMedicationFechaFin(value || '')}
                                        placeholder={t('dialogs.medication.endDatePlaceholder')}
                                        className="h-10"
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-sm font-semibold">{t('dialogs.medication.reason')}</Label>
                                <Textarea
                                    value={medicationMotivo}
                                    onChange={(e) => setMedicationMotivo(e.target.value)}
                                    placeholder={t('dialogs.medication.reasonPlaceholder')}
                                    className="min-h-[100px] resize-none"
                                />
                            </div>
                        </DialogBody>
                        <DialogFooter className="px-6 py-4 border-t gap-2">
                            <Button type="button" variant="outline" onClick={() => setIsMedicationDialogOpen(false)}>
                                {t('dialogs.cancel')}
                            </Button>
                            <Button type="submit" disabled={isSubmittingMedication} className="px-8">
                                {isSubmittingMedication && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                {t('dialogs.save')}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Delete Personal History Confirmation Dialog */}
            <Dialog open={!!deletingPersonalItem} onOpenChange={() => setDeletingPersonalItem(null)}>
                <DialogContent maxWidth="sm">
                    <DialogHeader>
                        <DialogTitle>{t('common.delete')}</DialogTitle>
                    </DialogHeader>
                    <DialogBody className="py-6 px-6">
                        <p className="text-muted-foreground">{t('common.confirmDelete')}</p>
                    </DialogBody>
                    <DialogFooter className="px-6 py-4 border-t gap-2">
                        <Button variant="outline" onClick={() => setDeletingPersonalItem(null)}>
                            {t('dialogs.cancel')}
                        </Button>
                        <Button variant="destructive" onClick={confirmDeletePersonal} disabled={isSubmittingPersonal} className="px-8">
                            {isSubmittingPersonal && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {t('common.delete')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Delete Family History Confirmation Dialog */}
            <Dialog open={!!deletingFamilyItem} onOpenChange={() => setDeletingFamilyItem(null)}>
                <DialogContent maxWidth="sm">
                    <DialogHeader>
                        <DialogTitle>{t('common.delete')}</DialogTitle>
                    </DialogHeader>
                    <DialogBody className="py-6 px-6">
                        <p className="text-muted-foreground">{t('common.confirmDelete')}</p>
                    </DialogBody>
                    <DialogFooter className="px-6 py-4 border-t gap-2">
                        <Button variant="outline" onClick={() => setDeletingFamilyItem(null)}>
                            {t('dialogs.cancel')}
                        </Button>
                        <Button variant="destructive" onClick={confirmDeleteFamily} disabled={isSubmittingFamily} className="px-8">
                            {isSubmittingFamily && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {t('common.delete')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Delete Allergy Confirmation Dialog */}
            <Dialog open={!!deletingAllergyItem} onOpenChange={() => setDeletingAllergyItem(null)}>
                <DialogContent maxWidth="sm">
                    <DialogHeader>
                        <DialogTitle>{t('common.delete')}</DialogTitle>
                    </DialogHeader>
                    <DialogBody className="py-6 px-6">
                        <p className="text-muted-foreground">{t('common.confirmDelete')}</p>
                    </DialogBody>
                    <DialogFooter className="px-6 py-4 border-t gap-2">
                        <Button variant="outline" onClick={() => setDeletingAllergyItem(null)}>
                            {t('dialogs.cancel')}
                        </Button>
                        <Button variant="destructive" onClick={confirmDeleteAllergy} disabled={isSubmittingAllergy} className="px-8">
                            {isSubmittingAllergy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {t('common.delete')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Delete Medication Confirmation Dialog */}
            <Dialog open={!!deletingMedicationItem} onOpenChange={() => setDeletingMedicationItem(null)}>
                <DialogContent maxWidth="sm">
                    <DialogHeader>
                        <DialogTitle>{t('common.delete')}</DialogTitle>
                    </DialogHeader>
                    <DialogBody className="py-6 px-6">
                        <p className="text-muted-foreground">{t('common.confirmDelete')}</p>
                    </DialogBody>
                    <DialogFooter className="px-6 py-4 border-t gap-2">
                        <Button variant="outline" onClick={() => setDeletingMedicationItem(null)}>
                            {t('dialogs.cancel')}
                        </Button>
                        <Button variant="destructive" onClick={confirmDeleteMedication} disabled={isSubmittingMedication} className="px-8">
                            {isSubmittingMedication && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {t('common.delete')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

// Image Viewer with zoom/pan controls
interface ImageViewerWithControlsProps {
    src: string;
    alt: string;
}

function ImageViewerWithControls({ src, alt }: ImageViewerWithControlsProps) {
    const [zoom, setZoom] = React.useState(1);
    const [position, setPosition] = React.useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = React.useState(false);
    const [dragStart, setDragStart] = React.useState({ x: 0, y: 0 });
    const containerRef = React.useRef<HTMLDivElement>(null);

    const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(true);
        setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!isDragging) return;
        e.preventDefault();
        setPosition({
            x: e.clientX - dragStart.x,
            y: e.clientY - dragStart.y,
        });
    };

    const handleMouseUp = () => {
        setIsDragging(false);
    };

    const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
        e.preventDefault();
        const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
        setZoom((prev) => Math.max(0.1, Math.min(prev * zoomFactor, 5)));
    };

    const zoomIn = () => setZoom((prev) => Math.min(prev + 0.2, 5));
    const zoomOut = () => setZoom((prev) => Math.max(prev - 0.2, 0.1));
    const resetView = () => { setZoom(1); setPosition({ x: 0, y: 0 }); };

    return (
        <div
            ref={containerRef}
            className="flex-1 w-full h-full overflow-hidden flex items-center justify-center relative bg-muted/20 cursor-grab"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onWheel={handleWheel}
        >
            <img
                src={src}
                alt={alt}
                className="max-w-full max-h-full object-contain transform-gpu"
                style={{
                    transform: `translate(${position.x}px, ${position.y}px) scale(${zoom})`,
                    transition: isDragging ? 'none' : 'transform 0.1s ease-out'
                }}
                draggable={false}
            />
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-background/80 p-2 rounded-lg backdrop-blur-sm border shadow-md">
                <Button variant="outline" size="icon" onClick={zoomOut} title="Alejar">
                    <ZoomOut className="h-4 w-4" />
                </Button>
                <span className="text-sm font-medium w-16 text-center bg-transparent select-none">
                    {(zoom * 100).toFixed(0)}%
                </span>
                <Button variant="outline" size="icon" onClick={zoomIn} title="Acercar">
                    <ZoomIn className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="icon" onClick={resetView} title="Centrar">
                    <RotateCcw className="h-4 w-4" />
                </Button>
            </div>
        </div>
    );
}

function parsePlanProximaCita(value: string | null | undefined): string {
    if (!value) return '';
    const trimmed = value.trim();
    try {
        const parsed = JSON.parse(trimmed);
        if (typeof parsed === 'object' && parsed !== null && Object.keys(parsed).length === 0) return '';
        if (typeof parsed === 'string') return parsed.trim();
        return '';
    } catch {
        return trimmed;
    }
}

interface TimelineRowProps {
    icon: React.ReactNode;
    /** Cabecera siempre visible: tipo, fecha y, plegado, una línea de vista previa. */
    summary: React.ReactNode;
    /** Queda a la derecha de la cabecera, sin interacción (estado, color...). */
    trailing?: React.ReactNode;
    /** Controles interactivos de la cabecera (menú de estado, editar...). No despliegan la fila. */
    actions?: React.ReactNode;
    expanded: boolean;
    /** Sin handler la fila no se despliega (p. ej. sesiones en el portal del paciente). */
    onToggle?: () => void;
    /** Resalta el registro ligado a la cita que se está atendiendo. */
    highlighted?: boolean;
    /** data-help-id de la cabecera (para que una guía señale este tipo de registro). */
    helpId?: string;
    /** Detalle completo, sin truncar. Solo se monta desplegado. */
    children?: React.ReactNode;
}

/**
 * Registro de la línea de tiempo: la cabecera se toca para desplegar el detalle
 * completo. Quién está abierto lo decide el padre (acordeón, uno a la vez).
 *
 * El clic se escucha en toda la cabecera; el botón interno está para el teclado y
 * los lectores de pantalla (su clic sube a la cabecera, no se maneja dos veces).
 * Las `actions` cortan la propagación, también la de los menús en portal de Radix.
 */
function TimelineRow({ icon, summary, trailing, actions, expanded, onToggle, highlighted = false, helpId, children }: TimelineRowProps) {
    const isExpandable = Boolean(onToggle);
    const isOpen = isExpandable && expanded;
    const summaryContent = (
        <>
            {icon}
            <div className="min-w-0 flex-1">{summary}</div>
        </>
    );
    return (
        <div
            className={cn(
                'border-b last:border-b-0 border-l-2 transition-colors',
                highlighted
                    ? 'border-l-primary bg-primary/5 dark:border-l-link dark:bg-link/10'
                    : cn('border-l-transparent', isOpen && 'bg-muted/30'),
            )}
        >
            <div
                data-help-id={helpId}
                className={cn('flex items-start gap-2 px-2.5 py-2', isExpandable && 'cursor-pointer transition-colors hover:bg-muted/50')}
                onClick={onToggle}
            >
                {isExpandable ? (
                    <button
                        type="button"
                        aria-expanded={isOpen}
                        className="flex min-w-0 flex-1 items-start gap-2 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        {summaryContent}
                    </button>
                ) : summaryContent}
                {trailing}
                {actions && (
                    <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        {actions}
                    </div>
                )}
                {isExpandable && (
                    <ChevronDown
                        aria-hidden
                        className={cn('mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200', isOpen && 'rotate-180')}
                    />
                )}
            </div>
            {/* 38px = padding de la fila + ícono + gap: el detalle arranca alineado con el texto de la cabecera. */}
            {isOpen && <div className="space-y-1 pb-2.5 pl-[38px] pr-2.5 text-xs">{children}</div>}
        </div>
    );
}

/** Below this width the session preview goes above its summary instead of beside it */
const TIMELINE_SPLIT_MIN_WIDTH = 520;

/**
 * Body of a timeline session with a chart of its own (odontogram, aesthetic map, periodontogram):
 * the preview on the left and the summary on the right.
 */
function TimelineSplit({ preview, children }: { preview: React.ReactNode; children: React.ReactNode }) {
    const ref = React.useRef<HTMLDivElement>(null);
    const width = usePanelWidth(ref);
    const split = width === 0 || width >= TIMELINE_SPLIT_MIN_WIDTH;
    return (
        <div ref={ref} className={cn('grid gap-3', split ? 'grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] items-start' : 'grid-cols-1')}>
            <div className="min-w-0">{preview}</div>
            <div className="min-w-0 space-y-1">{children}</div>
        </div>
    );
}

// Treatment Timeline Component with CRUD
export type TimelineFilter = 'all' | 'clinica' | 'odontograma' | 'estetica' | 'periodontograma' | 'appointment';

interface TreatmentTimelineProps {
    sessions: PatientSession[];
    appointments?: Appointment[];
    isLoading: boolean;
    isLoadingAppointments?: boolean;
    userId: string;
    userName?: string;
    doctors: { id: string; name: string }[];
    isLoadingDoctors: boolean;
    isSubmittingSession: boolean;
    onCreateSession: (userId: string, data: any, files?: File[]) => Promise<number | undefined>;
    onUpdateSession: (sessionId: number, userId: string, data: any, files?: File[], deletedAttachmentIds?: string[], existingAttachments?: any[]) => Promise<void>;
    onDeleteSession: (sessionId: number, userId: string) => Promise<void>;
    onSessionCreated?: (sesionId: number, stepId?: string) => void;
    editSessionId?: number | null;
    onFetchDoctors: () => Promise<void>;
    onRefreshAll: (userId: string) => Promise<void>;
    onLoadSessionAttachment: (sessionId: string, attachmentId: string) => Promise<Blob>;
    createTrigger?: number;
    onTriggerConsumed?: () => void;
    createOdontogramTrigger?: number;
    onOdontogramTriggerConsumed?: () => void;
    /** Bump to open the sheet of a new aesthetic session */
    createAestheticTrigger?: number;
    onAestheticTriggerConsumed?: () => void;
    /** Bump to open the sheet of a new periodontogram */
    createPerioTrigger?: number;
    onPerioTriggerConsumed?: () => void;
    /** Context of new aesthetic sessions (e.g. Mi Consultorio's appointment and doctor) */
    aestheticDefaults?: { doctorId?: string; doctorName?: string; appointmentId?: string };
    /** Patient's sex, for the body figure of their first aesthetic session */
    patientSex?: AestheticBodyFigure | null;
    sessionPrefill?: SessionPrefillData | null;
    onRefreshAppointments?: () => void;
    onAppointmentStatusUpdated?: (
        appointmentId: string,
        newStatus: AppointmentStatus,
        extra?: { cancellation_reason?: CancellationReason | null; cancellation_note?: string | null },
    ) => void;
    onEditAppointment?: (appointment: Appointment) => void;
    isDoctorMode?: boolean;
    /** Hide the header block (title, counter, filters, add-session button, filter chips). */
    hideToolbar?: boolean;
    /** Lock the timeline to one event type, overriding the interactive type filter. */
    forcedTypeFilter?: TimelineFilter;
    /** Show the clinical session color at the end of each list item. */
    showSessionColor?: boolean;
    /** View-only mode: hides session edit/delete and blocks appointment status changes. */
    readOnly?: boolean;
    /** Cita cuya sesión se resalta con la badge "Cita actual". Con este prop la sesión
     *  más reciente de la lista lleva además la badge "Última sesión". */
    linkedAppointmentId?: string;
}

export function TreatmentTimeline({ sessions, appointments = [], isLoading, isLoadingAppointments = false, userId, userName, doctors, isLoadingDoctors, isSubmittingSession, onCreateSession, onUpdateSession, onDeleteSession, onFetchDoctors, onRefreshAll, onLoadSessionAttachment, createTrigger = 0, onTriggerConsumed, createOdontogramTrigger = 0, onOdontogramTriggerConsumed, createAestheticTrigger = 0, onAestheticTriggerConsumed, createPerioTrigger = 0, onPerioTriggerConsumed, aestheticDefaults, patientSex, sessionPrefill, onSessionCreated, editSessionId, onRefreshAppointments, onAppointmentStatusUpdated, onEditAppointment, isDoctorMode = false, hideToolbar = false, forcedTypeFilter, showSessionColor = false, readOnly = false, linkedAppointmentId }: TreatmentTimelineProps) {
    const t = useTranslations('ClinicHistoryPage.timeline');
    const helpScope = useHelpScope();
    const tDental = useTranslations('DentalRecord');
    const tDialog = useTranslations('ClinicHistoryPage.sessionDialog');
    const tPage = useTranslations('ClinicHistoryPage');
    const tPatientHistory = useTranslations('PatientHistorySheet');
    const tAesthetic = useTranslations('AestheticRecord');
    const tStatus = useTranslations('AppointmentStatus');
    const tReason = useTranslations('CancellationReason');
    const locale = useLocale();
    const { toast } = useToast();
    const tPrint = useTranslations('ClinicHistoryPrint');
    const { printClinicHistory } = usePrintDocument();
    const { hasPermission } = usePermissions();
    const { displayOf } = useAppointmentStatusDisplay();
    const canPrintHistory = hasPermission(CLINICAL_HISTORY_PERMISSIONS.ANAMNESIS_VIEW);
    // Mismo gate que usa AppointmentPanel para habilitar el cambio de estado.
    const canUpdateAppointment = hasPermission(BUSINESS_CONFIG_PERMISSIONS.APPOINTMENT_UPDATE);
    // En el portal del paciente (/my-profile) la línea de tiempo es solo de lectura.
    const isPortalReadOnly = useReadOnly();
    /**
     * Quién puede cambiar el estado de una cita desde la línea de tiempo.
     * A propósito NO se mira `readOnly`: eso significa "no puede escribir en la
     * historia clínica", que es otra cosa — la recepcionista no tiene permisos
     * clínicos y necesita poder mover el estado de la cita igual.
     */
    const canChangeApptStatus = canUpdateAppointment && !isPortalReadOnly;
    // Sesiones estéticas: mockup local (sin backend todavía); el portal del paciente no las ve.
    const canViewAesthetic = hasPermission(AESTHETIC_RECORD_PERMISSIONS.VIEW) && !isPortalReadOnly;
    const canManageAesthetic = canViewAesthetic && !readOnly && hasPermission(AESTHETIC_RECORD_PERMISSIONS.REGISTER_SESSION);
    const { sessions: aestheticSessions, reload: reloadAestheticSessions } = useAestheticSessions(userId, canViewAesthetic);
    const canViewPerio = hasPermission(PERIO_RECORD_PERMISSIONS.VIEW) && !isPortalReadOnly;
    const canManagePerio = canViewPerio && !readOnly && hasPermission(PERIO_RECORD_PERMISSIONS.REGISTER_SESSION);
    const { exams: perioExams, reload: reloadPerioExams } = usePerioExams(userId, canViewPerio);
    const perioSummary = usePerioExamSummary();
    const tPerio = useTranslations('PerioRecord');
    const [isPrintingHistory, setIsPrintingHistory] = React.useState(false);

    const handlePrintHistory = React.useCallback(async () => {
        if (!userId || isPrintingHistory) return;
        setIsPrintingHistory(true);
        try {
            await printClinicHistory(userId, userName);
        } catch (error: any) {
            toast({
                variant: 'destructive',
                title: tPrint('errorTitle'),
                description: error?.message === 'no_data' ? tPrint('noData') : String(error?.message || error),
            });
        } finally {
            setIsPrintingHistory(false);
        }
    }, [userId, userName, isPrintingHistory, printClinicHistory, toast, tPrint]);

    const [openItems, setOpenItems] = React.useState<string[]>([]);

    const [isSessionDialogOpen, setIsSessionDialogOpen] = React.useState(false);
    const [isOdontogramDialogOpen, setIsOdontogramDialogOpen] = React.useState(false);
    const [isOdontogramViewerOpen, setIsOdontogramViewerOpen] = React.useState(false);
    /** Session the odontogram viewer opens on (the one picked in the timeline) */
    const [odontogramViewerSessionId, setOdontogramViewerSessionId] = React.useState<string | undefined>(undefined);
    const openOdontogramViewer = (sessionId?: string) => {
        setOdontogramViewerSessionId(sessionId);
        setIsOdontogramViewerOpen(true);
    };
    /** Header slots of the odontogram sheets, where the viewer puts its steps and Cancelar */
    const [odontogramCreateHeader, setOdontogramCreateHeader] = React.useState<HTMLDivElement | null>(null);
    const [odontogramViewHeader, setOdontogramViewHeader] = React.useState<HTMLDivElement | null>(null);
    /** Sheet of an aesthetic session: `sessionId` null creates one */
    const [aestheticSheet, setAestheticSheet] = React.useState<{ sessionId: string | null } | null>(null);
    const [deletingAesthetic, setDeletingAesthetic] = React.useState<AestheticSession | null>(null);
    /** Sheet of a periodontogram: `examId` null creates one */
    const [perioSheet, setPerioSheet] = React.useState<{ examId: string | null; compareWithId?: string } | null>(null);
    /** Latest periodontogram of the patient: "Comparar con hoy" opens it on Evolution */
    const latestPerio = React.useMemo(() => [...perioExams].filter((e) => e.status !== 'void').sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? -1 : 1) : a.date < b.date ? -1 : 1)).at(-1) ?? null, [perioExams]);
    const [deletingPerio, setDeletingPerio] = React.useState<PerioExam | null>(null);
    const [editingSession, setEditingSession] = React.useState<PatientSession | null>(null);
    const [deletingSession, setDeletingSession] = React.useState<PatientSession | null>(null);

    // Appointment panel state
    const [isApptPanelOpen, setIsApptPanelOpen] = React.useState(false);
    const [apptPanelAppointment, setApptPanelAppointment] = React.useState<Appointment | null>(null);
    const [apptPanelLinkedSessions, setApptPanelLinkedSessions] = React.useState<PatientSession[]>([]);
    const [isLoadingApptLinkedSessions, setIsLoadingApptLinkedSessions] = React.useState(false);
    const [pendingCancellation, setPendingCancellation] = React.useState<Appointment | null>(null);

    const { updateStatus } = useAppointmentStatus({
        onSuccess: (appointment, newStatus, extra) => {
            // Optimistically update the timeline list and the open panel so the
            // new status shows immediately (backend is eventually consistent).
            onAppointmentStatusUpdated?.(appointment.id, newStatus, extra);
            setApptPanelAppointment(prev =>
                prev && prev.id === appointment.id
                    ? {
                        ...prev,
                        status: newStatus,
                        cancellation_reason: newStatus === 'cancelled' ? extra?.cancellation_reason ?? null : null,
                        cancellation_note: newStatus === 'cancelled' ? extra?.cancellation_note ?? null : null,
                    }
                    : prev,
            );
            onRefreshAll?.(userId);
        },
    });

    const handleBillingSuccess = React.useCallback(() => {
        onRefreshAll?.(userId);
        onRefreshAppointments?.();
    }, [onRefreshAll, onRefreshAppointments, userId]);

    const handleApptStatusChange = React.useCallback(
        (appt: Appointment, newStatus: AppointmentStatus, extra?: { cancellation_reason?: CancellationReason; cancellation_note?: string }) => {
            if (!canChangeApptStatus) return;
            updateStatus({ appointment: appt, newStatus, ...extra });
        },
        [canChangeApptStatus, updateStatus],
    );

    const openApptPanel = React.useCallback(async (appt: Appointment) => {
        setApptPanelAppointment(appt);
        setIsApptPanelOpen(true);
        setIsLoadingApptLinkedSessions(true);
        try {
            const data = await api.get(API_ROUTES.CLINIC_HISTORY.PATIENT_SESSIONS, { user_id: userId });
            const raw: any[] = Array.isArray(data) ? data : (data.patient_sessions || data.data || []);

            // Match by appointment_id first; fall back to quote_id for older sessions.
            const match =
                raw.find((s: any) => s?.appointment_id != null && String(s.appointment_id) === String(appt.id)) ??
                (appt.quote_id
                    ? raw.find((s: any) => s?.quote_id != null && String(s.quote_id) === String(appt.quote_id))
                    : undefined);

            if (match) {
                const s = match;
                setApptPanelLinkedSessions([{
                    sesion_id: Number(s.sesion_id || s.id),
                    tipo_sesion: s.tipo_sesion,
                    fecha_sesion: s.fecha_sesion || '',
                    diagnostico: s.diagnostico || null,
                    procedimiento_realizado: s.procedimiento_realizado || '',
                    notas_clinicas: s.notas_clinicas || '',
                    plan_proxima_cita: s.plan_proxima_cita || undefined,
                    fecha_proxima_cita: s.fecha_proxima_cita || undefined,
                    doctor_id: s.doctor_id || null,
                    doctor_name: s.doctor_name || s.nombre_doctor || undefined,
                    nombre_doctor: s.nombre_doctor || s.doctor_name || undefined,
                    estado_odontograma: s.estado_odontograma,
                    tratamientos: s.tratamientos || [],
                    archivos_adjuntos: s.archivos_adjuntos || [],
                    quote_id: s.quote_id?.toString(),
                    quote_doc_no: s.quote_doc_no,
                    appointment_id: s.appointment_id?.toString(),
                }]);
            } else {
                setApptPanelLinkedSessions([]);
            }
        } catch {
            setApptPanelLinkedSessions([]);
        } finally {
            setIsLoadingApptLinkedSessions(false);
        }
    }, [userId]);

    const [typeFilter, setTypeFilter] = React.useState<TimelineFilter>('all');
    const [doctorFilter, setDoctorFilter] = React.useState<string>('all');

    // Prefill state for ClinicSessionDialog
    const [sessionPrefillData, setSessionPrefillData] = React.useState<{
        doctor_id?: string; doctor_name?: string;
        procedimiento_realizado?: string; plan_proxima_cita?: string;
        fecha_proxima_cita?: string; quote_id?: string;
    } | undefined>(undefined);
    const [sessionPrefillTreatments, setSessionPrefillTreatments] = React.useState<{ numero_diente: number | null; descripcion: string }[]>([]);
    const [sessionStepId, setSessionStepId] = React.useState('');

    React.useEffect(() => {
        if (readOnly) return;
        if (createTrigger > 0) {
            setEditingSession(null);
            setSessionPrefillData({
                doctor_id: sessionPrefill?.doctor_id || '',
                doctor_name: sessionPrefill?.doctor_name || '',
                procedimiento_realizado: sessionPrefill?.step_name
                    ? `${sessionPrefill.step_number ? `Paso ${sessionPrefill.step_number}: ` : ''}${sessionPrefill.step_name}`
                    : '',
                plan_proxima_cita: sessionPrefill?.notes ?? '',
                fecha_proxima_cita: '',
                quote_id: '',
            });
            setSessionPrefillTreatments([]);
            setSessionStepId(sessionPrefill?.step_id || '');
            onFetchDoctors();
            setIsSessionDialogOpen(true);
            onTriggerConsumed?.();
        }
    }, [createTrigger]); // eslint-disable-line react-hooks/exhaustive-deps

    React.useEffect(() => {
        if (readOnly) return;
        if (createOdontogramTrigger > 0) {
            setIsOdontogramDialogOpen(true);
            onOdontogramTriggerConsumed?.();
        }
    }, [createOdontogramTrigger]); // eslint-disable-line react-hooks/exhaustive-deps

    React.useEffect(() => {
        if (!canManageAesthetic) return;
        if (createAestheticTrigger > 0) {
            setAestheticSheet({ sessionId: null });
            onAestheticTriggerConsumed?.();
        }
    }, [createAestheticTrigger]); // eslint-disable-line react-hooks/exhaustive-deps

    React.useEffect(() => {
        if (!canManagePerio) return;
        if (createPerioTrigger > 0) {
            setPerioSheet({ examId: null });
            onPerioTriggerConsumed?.();
        }
    }, [createPerioTrigger]); // eslint-disable-line react-hooks/exhaustive-deps

    // Attachment viewer state
    const [viewingAttachment, setViewingAttachment] = React.useState<{ id: string; name: string; mimeType?: string } | null>(null);
    const [attachmentContent, setAttachmentContent] = React.useState<string | null>(null);
    const [isLoadingAttachment, setIsLoadingAttachment] = React.useState(false);

    // Helper to convert blob to base64
    const blobToBase64 = (blob: Blob): Promise<string> => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    };

    // Handle viewing an attachment from timeline
    const handleViewTimelineAttachment = async (attachment: any, sessionId: number) => {
        const attachmentId = attachment.id || attachment.ruta;
        setViewingAttachment({
            id: attachmentId,
            name: attachment.file_name || attachment.nombre || attachment.name || 'Attachment',
            mimeType: attachment.mime_type || attachment.tipo
        });
        setIsLoadingAttachment(true);
        try {
            const blob = await onLoadSessionAttachment(String(sessionId), attachmentId);
            const base64 = await blobToBase64(blob);
            setAttachmentContent(base64);
        } catch (error) {
            console.error('Failed to load attachment:', error);
            toast({ title: t('toast.error'), description: 'Failed to load attachment', variant: 'destructive' });
            setAttachmentContent(null);
        } finally {
            setIsLoadingAttachment(false);
        }
    };

    // Handle viewing an attachment from dialog
    const handleViewDialogAttachment = async (attachment: any, sessionId: number) => {
        const attachmentId = attachment.id || attachment.ruta;
        setViewingAttachment({
            id: attachmentId,
            name: attachment.file_name || attachment.nombre || attachment.name || 'Attachment',
            mimeType: attachment.mime_type || attachment.tipo
        });
        setIsLoadingAttachment(true);
        try {
            const blob = await onLoadSessionAttachment(String(sessionId), attachmentId);
            const base64 = await blobToBase64(blob);
            setAttachmentContent(base64);
        } catch (error) {
            console.error('Failed to load attachment:', error);
            toast({ title: tDialog('toast.error'), description: 'Failed to load attachment', variant: 'destructive' });
            setAttachmentContent(null);
        } finally {
            setIsLoadingAttachment(false);
        }
    };

    const toggleItem = (id: string) => {
        setOpenItems(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
    };

    React.useEffect(() => {
        if (sessions.length > 0) {
            const lastSessionId = String(sessions[0].sesion_id);
            if (!openItems.includes(lastSessionId)) {
                setOpenItems([lastSessionId]);
            }
        }
    }, [sessions]);

    const handleAddSession = (_tipo: 'clinica' | 'odontograma' = 'clinica') => {
        const lastSession = sessions.length > 0 ? sessions[0] : null;
        setEditingSession(null);
        setSessionPrefillData({
            doctor_id: '',
            doctor_name: '',
            procedimiento_realizado: parsePlanProximaCita(lastSession?.plan_proxima_cita) || '',
            plan_proxima_cita: '',
            fecha_proxima_cita: '',
            quote_id: '',
        });
        setSessionPrefillTreatments([]);
        setSessionStepId('');
        onFetchDoctors();
        setIsSessionDialogOpen(true);
    };

    const handleEditSession = (session: PatientSession) => {
        setEditingSession(session);
        setSessionPrefillData(undefined);
        setSessionPrefillTreatments([]);
        setSessionStepId('');
        onFetchDoctors();
        setIsSessionDialogOpen(true);
    };

    // Open edit dialog when editSessionId is provided from outside (e.g. treatment plan step)
    React.useEffect(() => {
        if (!editSessionId) return;
        const session = sessions.find(s => s.sesion_id === editSessionId);
        if (session) {
            handleEditSession(session);
        }
    }, [editSessionId]); // eslint-disable-line react-hooks/exhaustive-deps

    const handleDeleteSession = (session: PatientSession) => {
        setDeletingSession(session);
    };

    const deleteSessionAction = useAsyncAction(
        async () => {
            if (!deletingSession) return;
            await onDeleteSession(deletingSession.sesion_id, userId);
        },
        {
            onSuccess: () => {
                toast({ title: t('toast.success'), description: t('toast.deleteSuccess') });
                setDeletingSession(null);
            },
            errorTitle: t('toast.error'),
        }
    );

    const describeAestheticError = useAestheticErrorMessage();
    const deleteAestheticAction = useAsyncAction(
        async () => {
            if (deletingAesthetic) await deleteAestheticSession(userId, deletingAesthetic.id);
        },
        {
            onSuccess: async () => {
                toast({ title: tAesthetic('toast.deleted') });
                setDeletingAesthetic(null);
                await reloadAestheticSessions();
            },
            errorTitle: tAesthetic('deleteDialog.errorTitle'),
            describeError: describeAestheticError,
            // Someone else closed or deleted it: the list was out of date, and the button goes away with it
            onError: (error) => {
                if (!isSessionLockedError(error)) return;
                setDeletingAesthetic(null);
                reloadAestheticSessions();
            },
        }
    );

    const describePerioError = usePerioErrorMessage();
    const deletePerioAction = useAsyncAction(
        async () => {
            if (deletingPerio) await deletePerioExam(deletingPerio.id);
        },
        {
            onSuccess: async () => {
                toast({ title: tPerio('timeline.deleted') });
                setDeletingPerio(null);
                await reloadPerioExams();
            },
            errorTitle: tPerio('timeline.deleteError'),
            describeError: describePerioError,
            // Closed or deleted by someone else: the list was out of date
            onError: (error) => {
                if (!isExamLockedError(error)) return;
                setDeletingPerio(null);
                reloadPerioExams();
            },
        }
    );

    const handleSaveViaDialog = async (data: ClinicSessionFormData) => {
        if (editingSession?.sesion_id) {
            const existingAtts = editingSession.archivos_adjuntos || [];
            const keptAtts = existingAtts.filter(a => !data.deletedAttachmentIds?.includes(String(a.id)));
            await onUpdateSession(
                editingSession.sesion_id,
                userId,
                {
                    doctor_id: data.doctor_id,
                    doctor_name: data.doctor_name,
                    fecha_sesion: data.fecha_sesion,
                    procedimiento_realizado: data.procedimiento_realizado,
                    plan_proxima_cita: data.plan_proxima_cita || '',
                    fecha_proxima_cita: data.fecha_proxima_cita || '',
                    quote_id: data.quote_id,
                    tratamientos: data.tratamientos,
                },
                data.archivos_adjuntos,
                data.deletedAttachmentIds,
                keptAtts,
            );
        } else {
            const newSesionId = await onCreateSession(userId, {
                doctor_id: data.doctor_id,
                doctor_name: data.doctor_name,
                fecha_sesion: data.fecha_sesion,
                procedimiento_realizado: data.procedimiento_realizado,
                plan_proxima_cita: data.plan_proxima_cita || '',
                fecha_proxima_cita: data.fecha_proxima_cita || '',
                quote_id: data.quote_id,
                step_id: sessionStepId,
                tratamientos: data.tratamientos,
            }, data.archivos_adjuntos);
            if (newSesionId && onSessionCreated) {
                onSessionCreated(newSesionId, sessionStepId);
            }
        }
        onRefreshAll(userId);
    };

    const formatDate = (dateString: string | null | undefined) => {
        if (!dateString) return '';
        try {
            return formatDisplayDateWithWeekday(dateString, locale);
        } catch {
            return '';
        }
    };

    type TimelineItem =
        | { kind: 'session'; date: Date; data: PatientSession }
        | { kind: 'aesthetic'; date: Date; data: AestheticSession }
        | { kind: 'perio'; date: Date; data: PerioExam }
        | { kind: 'appointment'; date: Date; data: Appointment };

    const timelineDoctorName = (item: TimelineItem): string | undefined =>
        item.kind === 'session' ? item.data.nombre_doctor || item.data.doctor_name : item.data.doctorName;

    const timelineType = (item: TimelineItem): Exclude<TimelineFilter, 'all'> => {
        if (item.kind === 'appointment') return 'appointment';
        if (item.kind === 'aesthetic') return 'estetica';
        if (item.kind === 'perio') return 'periodontograma';
        return item.data.tipo_sesion === 'odontograma' ? 'odontograma' : 'clinica';
    };

    const allItems = React.useMemo((): TimelineItem[] => {
        const sessionItems: TimelineItem[] = sessions.map(s => ({
            kind: 'session' as const,
            date: s.fecha_sesion ? parseISO(s.fecha_sesion) : new Date(0),
            data: s,
        }));
        const appointmentItems: TimelineItem[] = appointments.map(a => {
            const startNode = a.start as any;
            const dtStr = startNode?.dateTime || `${a.date}T${a.time || '00:00'}:00`;
            const dt = parseISO(dtStr.replace(/Z$/, ''));
            return { kind: 'appointment' as const, date: isNaN(dt.getTime()) ? new Date(0) : dt, data: a };
        });
        const aestheticItems: TimelineItem[] = aestheticSessions.map(s => ({
            kind: 'aesthetic' as const,
            date: s.date ? parseISO(s.date) : new Date(0),
            data: s,
        }));
        const perioItems: TimelineItem[] = perioExams.map(e => ({
            kind: 'perio' as const,
            date: e.date ? parseISO(e.date) : new Date(0),
            data: e,
        }));
        return [...sessionItems, ...aestheticItems, ...perioItems, ...appointmentItems].sort(
            (a, b) => b.date.getTime() - a.date.getTime()
        );
    }, [sessions, aestheticSessions, perioExams, appointments]);

    const doctorOptions = React.useMemo(() => {
        const map = new Map<string, string>();
        for (const item of allItems) {
            const name = timelineDoctorName(item);
            if (name) map.set(name, name);
        }
        return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
    }, [allItems]); // eslint-disable-line react-hooks/exhaustive-deps -- `timelineDoctorName` only reads `item`

    const effectiveTypeFilter = forcedTypeFilter ?? typeFilter;

    const filteredItems = React.useMemo(() => {
        return allItems.filter(item => {
            if (effectiveTypeFilter !== 'all' && timelineType(item) !== effectiveTypeFilter) return false;
            if (doctorFilter !== 'all' && timelineDoctorName(item) !== doctorFilter) return false;
            return true;
        });
    }, [allItems, effectiveTypeFilter, doctorFilter]); // eslint-disable-line react-hooks/exhaustive-deps -- the helpers only read `item`

    const getItemKey = (item: { kind: string; data: any }, index: number) =>
        item.kind === 'appointment' ? `appt-${item.data.id}-${index}` : item.kind === 'aesthetic' ? `aesthetic-${item.data.id}` : item.kind === 'perio' ? `perio-${item.data.id}` : `session-${item.data.sesion_id}`;

    // Sesión más reciente de la lista. No es `filteredItems[0]`: la lista está ordenada
    // por fecha y puede arrancar con una cita.
    const latestSessionId = React.useMemo(() => {
        const latest = filteredItems.find(item => item.kind === 'session');
        return latest ? String((latest.data as PatientSession).sesion_id) : null;
    }, [filteredItems]);

    // Modo doctor: los registros son un acordeón (uno abierto a la vez). Por defecto se
    // abre el último realizado: las citas futuras encabezan la lista pero todavía no
    // pasaron. La elección del usuario se ata al paciente, así al cambiar de paciente
    // (Mi Consultorio reusa el componente) vuelve el default.
    const [expandedChoice, setExpandedChoice] = React.useState<{ userId: string; key: string | null } | null>(null);
    // Mismo criterio que la badge "Próxima" de las citas (`item.date > new Date()`).
    const defaultExpandedIndex = filteredItems.findIndex(item => !(item.date > new Date()));
    const defaultExpandedKey = filteredItems.length === 0
        ? null
        : getItemKey(filteredItems[Math.max(0, defaultExpandedIndex)], Math.max(0, defaultExpandedIndex));
    const expandedKey = expandedChoice?.userId === userId ? expandedChoice.key : defaultExpandedKey;
    const toggleExpanded = (key: string) => setExpandedChoice({ userId, key: expandedKey === key ? null : key });

    if (isLoading || isLoadingAppointments) {
        return (
            <div className="space-y-4">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
            </div>
        );
    }

    return (
        <div>
            <div data-help-id={composeHelpId(helpScope, 'section', 'timeline')} className="bg-card text-card-foreground rounded-xl shadow-sm border overflow-hidden flex flex-col">
                {!hideToolbar && (
                <>
                <div className="flex items-center justify-between px-3 py-3 border-b shrink-0 gap-2">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 dark:bg-link/15 flex items-center justify-center">
                            <Clock className="h-5 w-5 text-primary dark:text-link" />
                        </div>
                        <div>
                            <h3 className="text-lg font-semibold">{t('title')}</h3>
                            <p className="text-sm text-muted-foreground">
                                {t('eventCount', { shown: filteredItems.length, total: allItems.length })}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        {/* Print full clinic history (anamnesis + clinical sessions) */}
                        {canPrintHistory && (
                            <Button
                                data-help-id={composeHelpId(helpScope, 'btn', 'timeline-print')}
                                variant="outline"
                                size="icon"
                                className="h-9 w-9"
                                onClick={handlePrintHistory}
                                disabled={isPrintingHistory}
                                aria-label={tPrint('action')}
                                title={tPrint('action')}
                            >
                                {isPrintingHistory
                                    ? <Loader2 className="h-4 w-4 animate-spin" />
                                    : <Printer className="h-4 w-4" />}
                            </Button>
                        )}
                        {/* Filter button */}
                        {allItems.length > 0 && (
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button
                                        data-help-id={composeHelpId(helpScope, 'btn', 'timeline-filters')}
                                        variant="outline"
                                        size="icon"
                                        className="h-9 w-9 relative"
                                        aria-label="Filtros"
                                    >
                                        <SlidersHorizontal className="h-4 w-4" />
                                        {(typeFilter !== 'all' || doctorFilter !== 'all') && (
                                            <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-primary dark:bg-link" />
                                        )}
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-56">
                                    <DropdownMenuLabel className="text-xs">{t('filterEventType')}</DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    {([
                                        { value: 'all', label: t('filterAll') },
                                        { value: 'clinica', label: t('sessionTypeClinical') },
                                        { value: 'odontograma', label: t('sessionTypeOdontogram') },
                                        ...(canViewAesthetic ? [{ value: 'estetica', label: t('sessionTypeAesthetic') }] : []),
                                        ...(canViewPerio ? [{ value: 'periodontograma', label: t('sessionTypePeriodontogram') }] : []),
                                        { value: 'appointment', label: t('sessionTypeAppointment') },
                                    ] as { value: TimelineFilter; label: string }[]).map(opt => (
                                        <DropdownMenuItem
                                            key={opt.value}
                                            className="flex items-center justify-between text-sm py-1.5"
                                            onSelect={(e) => { e.preventDefault(); setTypeFilter(opt.value); }}
                                        >
                                            <span className={cn(typeFilter === opt.value && 'font-medium')}>{opt.label}</span>
                                            {typeFilter === opt.value && <Check className="h-4 w-4" />}
                                        </DropdownMenuItem>
                                    ))}
                                    {doctorOptions.length > 1 && (
                                        <>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuLabel className="text-xs">{t('filterDoctor')}</DropdownMenuLabel>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem
                                                className="flex items-center justify-between text-sm py-1.5"
                                                onSelect={(e) => { e.preventDefault(); setDoctorFilter('all'); }}
                                            >
                                                <span className={cn(doctorFilter === 'all' && 'font-medium')}>{t('filterAllDoctors')}</span>
                                                {doctorFilter === 'all' && <Check className="h-4 w-4" />}
                                            </DropdownMenuItem>
                                            {doctorOptions.map(opt => (
                                                <DropdownMenuItem
                                                    key={opt.value}
                                                    className="flex items-center justify-between text-sm py-1.5"
                                                    onSelect={(e) => { e.preventDefault(); setDoctorFilter(opt.value); }}
                                                >
                                                    <span className={cn(doctorFilter === opt.value && 'font-medium')}>{opt.label}</span>
                                                    {doctorFilter === opt.value && <Check className="h-4 w-4" />}
                                                </DropdownMenuItem>
                                            ))}
                                        </>
                                    )}
                                    {(typeFilter !== 'all' || doctorFilter !== 'all') && (
                                        <>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem
                                                onSelect={() => { setTypeFilter('all'); setDoctorFilter('all'); }}
                                                className="justify-center text-center text-destructive focus:text-destructive text-sm"
                                            >
                                                Limpiar filtros
                                            </DropdownMenuItem>
                                        </>
                                    )}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        )}
                        {/* Add session — hidden in doctor mode (the workspace owns
                            session creation) and whenever the viewer is read-only. */}
                        {!isDoctorMode && !readOnly && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button data-help-id={composeHelpId(helpScope, 'btn', 'timeline-add')} size="sm" className="h-8 gap-1.5">
                                    <Plus className="h-3.5 w-3.5" />
                                    <span className="hidden sm:inline">{t('addSession')}</span>
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem data-help-id={composeHelpId(helpScope, 'btn', 'timeline-add-clinical')} onClick={() => handleAddSession('clinica')}>
                                    <Stethoscope className="h-4 w-4 mr-2" />
                                    {t('sessionTypeClinical')}
                                </DropdownMenuItem>
                                <DropdownMenuItem data-help-id={composeHelpId(helpScope, 'btn', 'timeline-add-odontogram')} onClick={() => setIsOdontogramDialogOpen(true)}>
                                    <Smile className="h-4 w-4 mr-2" />
                                    {t('sessionTypeOdontogram')}
                                </DropdownMenuItem>
                                {canManageAesthetic && (
                                    <DropdownMenuItem data-help-id={composeHelpId(helpScope, 'btn', 'timeline-add-aesthetic')} onClick={() => setAestheticSheet({ sessionId: null })}>
                                        <Sparkles className="h-4 w-4 mr-2" />
                                        {t('sessionTypeAesthetic')}
                                    </DropdownMenuItem>
                                )}
                                {canManagePerio && (
                                    <DropdownMenuItem data-help-id={composeHelpId(helpScope, 'btn', 'timeline-add-periodontogram')} onClick={() => setPerioSheet({ examId: null })}>
                                        <Activity className="h-4 w-4 mr-2" />
                                        {t('sessionTypePeriodontogram')}
                                    </DropdownMenuItem>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                        )}
                    </div>
                </div>

                {/* Active filter chips */}
                {(typeFilter !== 'all' || doctorFilter !== 'all') && (
                    <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 border-b shrink-0">
                        {typeFilter !== 'all' && (
                            <Badge
                                variant="secondary"
                                className="gap-1 text-xs cursor-pointer hover:bg-muted-foreground/20 transition-colors"
                                onClick={() => setTypeFilter('all')}
                            >
                                {typeFilter === 'clinica' ? t('sessionTypeClinical') : typeFilter === 'odontograma' ? t('sessionTypeOdontogram') : typeFilter === 'estetica' ? t('sessionTypeAesthetic') : typeFilter === 'periodontograma' ? t('sessionTypePeriodontogram') : t('sessionTypeAppointment')}
                                <X className="h-3 w-3 ml-0.5" />
                            </Badge>
                        )}
                        {doctorFilter !== 'all' && (
                            <Badge
                                variant="secondary"
                                className="gap-1 text-xs cursor-pointer hover:bg-muted-foreground/20 transition-colors"
                                onClick={() => setDoctorFilter('all')}
                            >
                                {doctorFilter}
                                <X className="h-3 w-3 ml-0.5" />
                            </Badge>
                        )}
                    </div>
                )}
                </>
                )}

                <div>
                            {allItems.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-32 text-muted-foreground gap-2 p-4">
                                    <Clock className="w-6 h-6 opacity-40" />
                                    <p className="text-xs text-center">{t('noSessions')}</p>
                                </div>
                            ) : filteredItems.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-24 text-muted-foreground gap-1 p-4">
                                    <p className="text-xs">Sin resultados</p>
                                    {!hideToolbar && (
                                        <button onClick={() => { setTypeFilter('all'); setDoctorFilter('all'); }} className="text-xs text-primary dark:text-link hover:underline">Limpiar filtros</button>
                                    )}
                                </div>
                            ) : (
                                <div>
                                    {filteredItems.map((item, index) => {
                                        const key = getItemKey(item, index);
                                        if (item.kind === 'appointment') {
                                            const appt = item.data;
                                            const isFuture = item.date > new Date();
                                            const parseHM = (s?: string) => (s ? format(parseISO(s.replace(/Z$/, '')), 'HH:mm') : '');
                                            const startLabel = appt.time || parseHM(appt.start?.dateTime);
                                            const endLabel = parseHM(appt.end?.dateTime);
                                            const durationMin = appt.start?.dateTime && appt.end?.dateTime
                                                ? Math.max(0, Math.round((parseISO(appt.end.dateTime.replace(/Z$/, '')).getTime() - parseISO(appt.start.dateTime.replace(/Z$/, '')).getTime()) / 60000))
                                                : null;
                                            const treatmentNames = (appt.services ?? []).map((s) => s.name).filter(Boolean);
                                            const apptNotes = (appt.notes ?? '').trim();
                                            const ApptStatusIcon = getStatusIcon(appt.status, appt.cancellation_reason);
                                            const apptStatusDisplay = displayOf(appt.status);
                                            const apptStatusBadge = (
                                                <Badge
                                                    variant="custom"
                                                    className={cn('capitalize gap-1 text-xs px-2 py-0.5 self-start shrink-0', statusBadgeClassNames(apptStatusDisplay))}
                                                    style={statusBadgeInlineStyle(apptStatusDisplay)}
                                                >
                                                    <ApptStatusIcon className="h-3 w-3" />
                                                    {appt.status === 'cancelled' && appt.cancellation_reason
                                                        ? tReason(appt.cancellation_reason)
                                                        : tStatus(appt.status)}
                                                </Badge>
                                            );
                                            // El badge de estado abre el mismo menú de estados que la tabla de
                                            // citas y el panel lateral; sin permiso queda el badge plano.
                                            const apptStatusControl = canChangeApptStatus ? (
                                                <AppointmentStatusMenu
                                                    appointment={appt}
                                                    onChange={(newStatus, extra) => handleApptStatusChange(appt, newStatus, extra)}
                                                    onRequestCustomCancellation={() => setPendingCancellation(appt)}
                                                    className="self-start shrink-0"
                                                />
                                            ) : apptStatusBadge;
                                            const apptTypeBadge = (
                                                <Badge variant="secondary" className={cn('text-xs px-1.5 py-0 leading-relaxed', isFuture ? 'bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400')}>
                                                    {t('sessionTypeAppointment')}
                                                </Badge>
                                            );
                                            const apptUpcomingBadge = isFuture ? (
                                                <Badge variant="secondary" className="text-xs bg-violet-200 text-violet-800 dark:bg-violet-900/60 dark:text-violet-300 px-1.5 py-0 leading-relaxed font-medium">
                                                    {t('upcomingAppointment')}
                                                </Badge>
                                            ) : null;
                                            const apptIcon = (
                                                <div className={cn('w-5 h-5 rounded-full border-2 border-background shadow-sm flex items-center justify-center shrink-0 mt-0.5', isFuture ? 'bg-violet-50 dark:bg-violet-950' : 'bg-blue-50 dark:bg-blue-950')}>
                                                    {isFuture ? <CalendarSync className="h-3 w-3 text-violet-500 dark:text-violet-400" /> : <CalendarCheck className="h-3 w-3 text-blue-500 dark:text-blue-400" />}
                                                </div>
                                            );
                                            // Plegada: tipo, fecha/horas y una línea de vista previa. Desplegada: todo,
                                            // sin truncar (la etiqueta va inline para que el texto largo envuelva).
                                            // Fuera del modo doctor la cabecera suma presupuesto/factura, el menú de
                                            // estado y editar; el panel completo de la cita queda como acción del detalle.
                                            const isExpanded = expandedKey === key;
                                            const apptPreview = treatmentNames.length > 0 ? treatmentNames.join(', ') : apptNotes;
                                            return (
                                                <TimelineRow
                                                    key={key}
                                                    icon={apptIcon}
                                                    expanded={isExpanded}
                                                    onToggle={() => toggleExpanded(key)}
                                                    trailing={isDoctorMode ? apptStatusBadge : undefined}
                                                    actions={isDoctorMode ? undefined : (
                                                        <>
                                                            {apptStatusControl}
                                                            {/* Editar la cita (fecha, hora, agenda, doctor, tratamientos) en la
                                                                tarjeta inline. El gate vive en el consumidor: sin el permiso
                                                                correspondiente no pasa el handler y el botón no existe, así queda
                                                                fuera del alcance del rol médico.
                                                                A propósito NO se mira `readOnly`: eso significa "no puede escribir
                                                                en la historia clínica", que es otra cosa. La recepcionista no tiene
                                                                permisos clínicos y necesita poder reagendar igual. */}
                                                            {onEditAppointment && (
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="h-6 w-6"
                                                                    title={t('edit')}
                                                                    onClick={() => onEditAppointment(appt)}
                                                                >
                                                                    <Edit3 className="h-3.5 w-3.5" />
                                                                </Button>
                                                            )}
                                                        </>
                                                    )}
                                                    summary={
                                                        <>
                                                            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                                                {apptTypeBadge}
                                                                {apptUpcomingBadge}
                                                                <span className="text-xs font-medium text-foreground">
                                                                    {formatDisplayDateWithWeekday(item.date, locale)}{startLabel && ` · ${startLabel}`}{endLabel && ` → ${endLabel}`}
                                                                </span>
                                                                {durationMin != null && (
                                                                    <span className="text-xs text-muted-foreground">({t('apptDurationMin', { min: durationMin })})</span>
                                                                )}
                                                                {!isDoctorMode && appt.quote_doc_no && (
                                                                    <Badge variant="secondary" className="text-xs bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 px-1.5 py-0 leading-relaxed font-mono">
                                                                        {appt.quote_doc_no}
                                                                    </Badge>
                                                                )}
                                                                {!isDoctorMode && appt.invoice_id && (
                                                                    <Badge variant="secondary" className="text-xs bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 px-1.5 py-0 leading-relaxed font-mono">
                                                                        <FileText className="h-2.5 w-2.5 mr-0.5" />#{appt.invoice_id}
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            {!isExpanded && apptPreview && (
                                                                <p className="mt-0.5 truncate text-xs text-muted-foreground">{apptPreview}</p>
                                                            )}
                                                        </>
                                                    }
                                                >
                                                    <p className="break-words text-foreground">
                                                        <span className="text-muted-foreground">{t('apptCalendar')}:</span>{' '}
                                                        {appt.calendar_name || t('apptUnassigned')}
                                                    </p>
                                                    <p className="break-words text-foreground">
                                                        <span className="text-muted-foreground">{t('apptDoctor')}:</span>{' '}
                                                        {appt.doctorName || t('apptUnassigned')}
                                                    </p>
                                                    {treatmentNames.length > 0 && (
                                                        <p className="break-words text-foreground">
                                                            <span className="text-muted-foreground">{t('treatments')}:</span>{' '}
                                                            {treatmentNames.join(', ')}
                                                        </p>
                                                    )}
                                                    {apptNotes && (
                                                        <p className="whitespace-pre-wrap break-words text-foreground">
                                                            <span className="text-muted-foreground">{t('notes')}:</span>{' '}
                                                            {apptNotes}
                                                        </p>
                                                    )}
                                                    {/* Panel completo (cobro, sesión vinculada...). El modo doctor no lo usa y en
                                                        solo lectura (portal del paciente) solo se ve el registro. */}
                                                    {!isDoctorMode && !readOnly && (
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            className="mt-1 h-7 gap-1.5 text-xs"
                                                            onClick={() => openApptPanel(appt)}
                                                        >
                                                            <Eye className="h-3.5 w-3.5" />
                                                            {t('openAppointment')}
                                                        </Button>
                                                    )}
                                                </TimelineRow>
                                            );
                                        }
                                        if (item.kind === 'aesthetic') {
                                            const aesthetic = item.data;
                                            const isLinkedToAppointment = Boolean(linkedAppointmentId && aesthetic.appointmentId === linkedAppointmentId);
                                            const canExpandAesthetic = !isPortalReadOnly;
                                            const isExpanded = canExpandAesthetic && expandedKey === key;
                                            const preview = aestheticSessionPreview(aesthetic) || aesthetic.title;
                                            return (
                                                <TimelineRow
                                                    key={key}
                                                    icon={(
                                                        <div className="w-5 h-5 rounded-full border-2 border-background shadow-sm bg-card flex items-center justify-center shrink-0 mt-0.5">
                                                            <Sparkles className="h-3 w-3 text-rose-500 dark:text-rose-400" />
                                                        </div>
                                                    )}
                                                    expanded={isExpanded}
                                                    onToggle={canExpandAesthetic ? () => toggleExpanded(key) : undefined}
                                                    highlighted={isLinkedToAppointment}
                                                    summary={
                                                        <>
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <Badge variant="secondary" className="text-xs px-1.5 py-0 leading-relaxed bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400">
                                                                    {t('sessionTypeAesthetic')}
                                                                </Badge>
                                                                <span className="text-xs font-medium text-foreground">{formatDate(aesthetic.date)}</span>
                                                                <AestheticStatusChip status={aesthetic.status} completeness={aesthetic.completeness} />
                                                                {isLinkedToAppointment && (
                                                                    <Badge variant="default" className="rounded-full text-[10px] shadow-sm dark:border-link/40 dark:bg-link/20 dark:text-link">
                                                                        {t('currentAppointmentBadge')}
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            {!isExpanded && (
                                                                <p className="mt-0.5 truncate text-xs text-muted-foreground">{preview}</p>
                                                            )}
                                                        </>
                                                    }
                                                >
                                                    <TimelineSplit preview={<AestheticSessionPreview session={aesthetic} onOpen={() => setAestheticSheet({ sessionId: aesthetic.id })} />}>
                                                        <p className="break-words font-medium text-foreground">{aesthetic.title}</p>
                                                        <AestheticSessionDetails session={aesthetic} />
                                                        <div className="flex flex-wrap items-center gap-2 pt-1">
                                                            <Button
                                                                type="button"
                                                                variant={canManageAesthetic && isOpenStatus(aesthetic.status) ? 'default' : 'outline'}
                                                                size="sm"
                                                                className="h-7 gap-1.5 text-xs"
                                                                data-help-id={composeHelpId(helpScope, 'btn', 'timeline-open-aesthetic')}
                                                                onClick={() => setAestheticSheet({ sessionId: aesthetic.id })}
                                                            >
                                                                {canManageAesthetic && isOpenStatus(aesthetic.status) ? <Edit3 className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                                                {canManageAesthetic && isOpenStatus(aesthetic.status) ? tAesthetic('flow.timeline.continue') : t('viewAestheticSession')}
                                                            </Button>
                                                            {/* A closed session is part of the clinical record: it is amended, not deleted */}
                                                            {canManageAesthetic && isOpenStatus(aesthetic.status) && (
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="h-7 gap-1.5 text-xs text-destructive hover:text-destructive"
                                                                    onClick={() => setDeletingAesthetic(aesthetic)}
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                    {tPage('common.delete')}
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </TimelineSplit>
                                                </TimelineRow>
                                            );
                                        }
                                        if (item.kind === 'perio') {
                                            const exam = item.data;
                                            const isLinkedToAppointment = Boolean(linkedAppointmentId && exam.appointmentId === linkedAppointmentId);
                                            const canExpandPerio = !isPortalReadOnly;
                                            const isExpanded = canExpandPerio && expandedKey === key;
                                            const isOpenExam = exam.status === 'probing' || exam.status === 'probed' || exam.status === 'diagnosed';
                                            return (
                                                <TimelineRow
                                                    key={key}
                                                    helpId={composeHelpId(helpScope, 'btn', 'timeline-row-perio')}
                                                    icon={(
                                                        <div className="w-5 h-5 rounded-full border-2 border-background shadow-sm bg-card flex items-center justify-center shrink-0 mt-0.5">
                                                            <Activity className="h-3 w-3 text-rose-600 dark:text-rose-400" />
                                                        </div>
                                                    )}
                                                    expanded={isExpanded}
                                                    onToggle={canExpandPerio ? () => toggleExpanded(key) : undefined}
                                                    highlighted={isLinkedToAppointment}
                                                    summary={
                                                        <>
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <Badge variant="secondary" className="text-xs px-1.5 py-0 leading-relaxed bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400">
                                                                    {t('sessionTypePeriodontogram')}
                                                                </Badge>
                                                                <span className="text-xs font-medium text-foreground">{formatDate(exam.date)}</span>
                                                                <PerioStatusChip status={exam.status} completeness={exam.completeness} />
                                                                {isLinkedToAppointment && (
                                                                    <Badge variant="default" className="rounded-full text-[10px] shadow-sm dark:border-link/40 dark:bg-link/20 dark:text-link">
                                                                        {t('currentAppointmentBadge')}
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            {!isExpanded && (
                                                                <p className="mt-0.5 truncate text-xs text-muted-foreground">{perioSummary(exam)}</p>
                                                            )}
                                                        </>
                                                    }
                                                >
                                                    <TimelineSplit preview={<PerioExamPreview exam={exam} onOpen={() => setPerioSheet({ examId: exam.id })} />}>
                                                        <p className="break-words font-medium text-foreground">{exam.title || t('sessionTypePeriodontogram')}</p>
                                                        <PerioExamDetails exam={exam} />
                                                        <div className="flex flex-wrap items-center gap-2 pt-1">
                                                            <Button
                                                                type="button"
                                                                variant={canManagePerio && isOpenExam ? 'default' : 'outline'}
                                                                size="sm"
                                                                className="h-7 gap-1.5 text-xs"
                                                                data-help-id={composeHelpId(helpScope, 'btn', 'timeline-open-perio')}
                                                                onClick={() => setPerioSheet({ examId: exam.id })}
                                                            >
                                                                {canManagePerio && isOpenExam ? <Edit3 className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                                                {canManagePerio && isOpenExam ? tPerio('timeline.continue') : t('viewPeriodontogram')}
                                                            </Button>
                                                            {latestPerio && latestPerio.id !== exam.id && exam.status !== 'void' && (
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="sm"
                                                                    className="h-7 gap-1.5 text-xs"
                                                                    data-help-id={composeHelpId(helpScope, 'btn', 'timeline-compare-perio')}
                                                                    onClick={() => setPerioSheet({ examId: latestPerio.id, compareWithId: exam.id })}
                                                                >
                                                                    <GitCompareArrows className="h-3.5 w-3.5" />
                                                                    {tPerio('timeline.compare')}
                                                                </Button>
                                                            )}
                                                            {/* A closed periodontogram is part of the clinical record: it is not deleted */}
                                                            {canManagePerio && isOpenExam && (
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="h-7 gap-1.5 text-xs text-destructive hover:text-destructive"
                                                                    data-help-id={composeHelpId(helpScope, 'btn', 'timeline-delete-perio')}
                                                                    onClick={() => setDeletingPerio(exam)}
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                    {tPage('common.delete')}
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </TimelineSplit>
                                                </TimelineRow>
                                            );
                                        }
                                        const session = item.data as PatientSession;
                                        const isOdontogramSession = session.tipo_sesion === 'odontograma';
                                        const Icon = isOdontogramSession ? Smile : Stethoscope;
                                        const isLinkedToAppointment = Boolean(
                                            linkedAppointmentId && String(session.appointment_id ?? '') === linkedAppointmentId
                                        );
                                        const isLatestSession = Boolean(
                                            linkedAppointmentId && !isLinkedToAppointment && latestSessionId === String(session.sesion_id)
                                        );
                                        const sessionIcon = (
                                            <div className="w-5 h-5 rounded-full border-2 border-background shadow-sm bg-card flex items-center justify-center shrink-0 mt-0.5">
                                                <Icon className={cn('h-3 w-3', isOdontogramSession ? 'text-purple-500 dark:text-purple-400' : 'text-primary dark:text-link')} />
                                            </div>
                                        );
                                        const sessionTypeBadge = (
                                            <Badge variant="secondary" className={cn('text-xs px-1.5 py-0 leading-relaxed', isOdontogramSession ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400' : 'bg-primary/10 text-primary dark:bg-link/15 dark:text-link')}>
                                                {isOdontogramSession ? t('sessionTypeOdontogram') : t('sessionTypeClinical')}
                                            </Badge>
                                        );
                                        // En oscuro `--primary` es un gris de relleno, así que la badge de la cita
                                        // actual perdería el sentido de realce: pasa a la pastilla de `--link`.
                                        const contextBadges = (
                                            <>
                                                {isLinkedToAppointment && (
                                                    <Badge variant="default" className="rounded-full text-[10px] shadow-sm dark:border-link/40 dark:bg-link/20 dark:text-link">
                                                        {t('currentAppointmentBadge')}
                                                    </Badge>
                                                )}
                                                {isLatestSession && (
                                                    <Badge variant="secondary" className="rounded-full border border-sky-200/80 bg-sky-50 text-[10px] font-medium text-sky-700 hover:bg-sky-50 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-400">
                                                        {t('latestSessionBadge')}
                                                    </Badge>
                                                )}
                                            </>
                                        );
                                        const sessionColorDot = showSessionColor && session.color ? (
                                            <span
                                                className="mt-1 block h-3 w-3 shrink-0 rounded-full border"
                                                style={{ backgroundColor: session.color }}
                                                aria-label={`${tPatientHistory('columns.color')}: ${session.color}`}
                                                title={session.color}
                                            />
                                        ) : null;
                                        // Plegada: tipo, fecha y el procedimiento en una línea. Desplegada: el resto
                                        // (Próxima cita al final si hay). En el portal del paciente se ve el registro,
                                        // no el detalle clínico, así que la sesión no se despliega.
                                        const canExpandSession = !isPortalReadOnly;
                                        const isExpanded = canExpandSession && expandedKey === key;
                                        // Editar/eliminar: no en modo doctor (Mi Consultorio gestiona sus sesiones)
                                        // ni en solo lectura. El odontograma se edita desde su propio visor.
                                        const canManageSession = !isDoctorMode && !readOnly && !isOdontogramSession;
                                        const sessionDoctorName = session.nombre_doctor || session.doctor_name;
                                        const planProximaCita = parsePlanProximaCita(session.plan_proxima_cita);
                                        const treatmentLabels = (session.tratamientos ?? [])
                                            .map((tr: any) => [tr.numero_diente ? `${tr.numero_diente}:` : '', tr.descripcion].filter(Boolean).join(' '))
                                            .filter(Boolean);
                                        const hasNextPlan = (!!planProximaCita && planProximaCita.trim() !== '') || !!session.fecha_proxima_cita;
                                        const attachments = (session.archivos_adjuntos ?? [])
                                            .filter((file: any) => file.file_name || file.ruta);
                                        // Resumen del odontograma: se agrupan las piezas por condición para que la
                                        // sesión informe qué se marcó sin tener que abrir el odontograma completo.
                                        const odontogramGroups = isOdontogramSession
                                            ? groupTeethByCondition(session.estado_odontograma)
                                            : [];
                                        const sessionPreview = session.procedimiento_realizado?.trim()
                                            || (isOdontogramSession ? t('odontogramUpdate') : t('noTitle'));
                                        const sessionDetails = (
                                            <>
                                                {odontogramGroups.length > 0 && (
                                                    <div className="space-y-0.5">
                                                        <p className="text-muted-foreground">{t('odontogramUpdate')}:</p>
                                                        <div className="space-y-0.5">
                                                            {odontogramGroups.map(([condition, teeth]) => {
                                                                const def = getProcedure(condition);
                                                                const label = def ? tDental(`procedures.${condition}.label`) : condition;
                                                                return (
                                                                    <div key={condition} className="flex min-w-0 flex-wrap items-center gap-x-1.5">
                                                                        {def && (
                                                                            <span
                                                                                className="inline-flex items-center rounded px-1 py-0.5 font-mono text-[10px] font-bold text-white"
                                                                                style={{ backgroundColor: def.color }}
                                                                            >
                                                                                {def.code}
                                                                            </span>
                                                                        )}
                                                                        <span className="text-foreground">{label}:</span>
                                                                        <span className="text-muted-foreground tabular-nums">
                                                                            {teeth.sort((a, b) => Number(a) - Number(b)).join(', ')}
                                                                        </span>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                )}
                                                {session.procedimiento_realizado && (
                                                    <p className="whitespace-pre-wrap break-words text-foreground">
                                                        <span className="text-muted-foreground">{t('procedure')}:</span>{' '}
                                                        {session.procedimiento_realizado}
                                                    </p>
                                                )}
                                                {sessionDoctorName && (
                                                    <p className="break-words text-foreground">
                                                        <span className="text-muted-foreground">{t('apptDoctor')}:</span>{' '}
                                                        {sessionDoctorName}
                                                    </p>
                                                )}
                                                {session.diagnostico && session.diagnostico.trim() !== '' && (
                                                    <p className="whitespace-pre-wrap break-words text-foreground">
                                                        <span className="text-muted-foreground">{t('diagnosis')}:</span>{' '}
                                                        {session.diagnostico}
                                                    </p>
                                                )}
                                                {session.notas_clinicas && session.notas_clinicas.trim() !== '' && (
                                                    <p className="whitespace-pre-wrap break-words text-foreground">
                                                        <span className="text-muted-foreground">{t('notes')}:</span>{' '}
                                                        {session.notas_clinicas}
                                                    </p>
                                                )}
                                                {treatmentLabels.length > 0 && (
                                                    <p className="break-words text-foreground">
                                                        <span className="text-muted-foreground">{t('treatments')}:</span>{' '}
                                                        {treatmentLabels.join(', ')}
                                                    </p>
                                                )}
                                                {attachments.length > 0 && (
                                                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                                                        <span className="text-muted-foreground">{t('attachments')}:</span>
                                                        {attachments.map((file: any, fileIndex: number) => (
                                                            <button
                                                                key={`${session.sesion_id}-attachment-${fileIndex}`}
                                                                type="button"
                                                                onClick={() => handleViewTimelineAttachment(file, session.sesion_id)}
                                                                className="flex min-w-0 max-w-full items-center gap-1 rounded border bg-background px-1.5 py-0.5 text-left text-foreground transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                                            >
                                                                <FileText className="h-3 w-3 shrink-0 text-amber-500 dark:text-amber-400" />
                                                                <span className="break-all">{file.file_name || file.ruta}</span>
                                                            </button>
                                                        ))}
                                                    </div>
                                                )}
                                                {hasNextPlan && (
                                                    <p className="whitespace-pre-wrap break-words text-foreground">
                                                        <span className="text-muted-foreground">{t('nextPlan')}:</span>{' '}
                                                        {planProximaCita}
                                                        {session.fecha_proxima_cita && ` (${formatDate(session.fecha_proxima_cita)})`}
                                                    </p>
                                                )}
                                                {(isOdontogramSession || canManageSession) && (
                                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                                        {isOdontogramSession && (
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                className="h-7 gap-1.5 text-xs"
                                                                data-help-id={composeHelpId(helpScope, 'btn', 'timeline-open-odontogram')}
                                                                onClick={() => openOdontogramViewer(String(session.sesion_id))}
                                                            >
                                                                <Smile className="h-3.5 w-3.5" />
                                                                {t('viewOdontogram')}
                                                            </Button>
                                                        )}
                                                        {canManageSession && (
                                                            <>
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="sm"
                                                                    className="h-7 gap-1.5 text-xs"
                                                                    onClick={() => handleEditSession(session)}
                                                                >
                                                                    <Edit3 className="h-3.5 w-3.5" />
                                                                    {tPage('common.edit')}
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="h-7 gap-1.5 text-xs text-destructive hover:text-destructive"
                                                                    onClick={() => handleDeleteSession(session)}
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                    {tPage('common.delete')}
                                                                </Button>
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                            </>
                                        );
                                        return (
                                            <TimelineRow
                                                key={key}
                                                icon={sessionIcon}
                                                expanded={isExpanded}
                                                onToggle={canExpandSession ? () => toggleExpanded(key) : undefined}
                                                highlighted={isLinkedToAppointment}
                                                trailing={sessionColorDot}
                                                summary={
                                                    <>
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            {sessionTypeBadge}
                                                            <span className="text-xs font-medium text-foreground">{formatDate(session.fecha_sesion)}</span>
                                                            {contextBadges}
                                                            {!isDoctorMode && session.quote_doc_no && (
                                                                <Badge variant="secondary" className="text-xs bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 px-1.5 py-0 leading-relaxed font-mono">
                                                                    {session.quote_doc_no}
                                                                </Badge>
                                                            )}
                                                            {!isDoctorMode && session.invoice_id && (
                                                                <Badge variant="secondary" className="text-xs bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 px-1.5 py-0 leading-relaxed font-mono">
                                                                    <FileText className="h-2.5 w-2.5 mr-0.5" />#{session.invoice_id}
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        {!isExpanded && (
                                                            <p className="mt-0.5 truncate text-xs text-muted-foreground">{sessionPreview}</p>
                                                        )}
                                                        {/* Sin despliegue (portal) el doctor queda visible en la cabecera. */}
                                                        {!canExpandSession && sessionDoctorName && (
                                                            <p className="truncate text-xs text-muted-foreground">{sessionDoctorName}</p>
                                                        )}
                                                    </>
                                                }
                                            >
                                                {isOdontogramSession ? (
                                                    <TimelineSplit
                                                        preview={
                                                            <OdontogramSessionPreview
                                                                state={session.estado_odontograma}
                                                                onOpen={() => openOdontogramViewer(String(session.sesion_id))}
                                                            />
                                                        }
                                                    >
                                                        {sessionDetails}
                                                    </TimelineSplit>
                                                ) : sessionDetails}
                                            </TimelineRow>
                                        );
                                    })}
                                </div>
                            )}
                </div>
            </div>


            {/* Session Dialog — unified ClinicSessionDialog */}
            <ClinicSessionDialog
                open={isSessionDialogOpen}
                onOpenChange={setIsSessionDialogOpen}
                onSave={handleSaveViaDialog}
                userId={userId}
                patientName={userName}
                showPatient
                showQuoteSelector
                showAttachments
                quoteId={sessionPrefillData?.quote_id || (editingSession as any)?.quote_id}
                existingSession={editingSession ?? undefined}
                prefillData={sessionPrefillData}
                prefillTreatments={sessionPrefillTreatments.length > 0 ? sessionPrefillTreatments : undefined}
            />

            {/* Delete Confirmation Dialog */}
            <Dialog
                open={!!deletingSession}
                onOpenChange={(next) => {
                    if (!next && deleteSessionAction.isPending) return;
                    if (!next) setDeletingSession(null);
                }}
            >
                <DialogContent maxWidth="sm">
                    <DialogHeader>
                        <DialogTitle>{tPage('common.delete')}</DialogTitle>
                    </DialogHeader>
                    <DialogBody className="py-6 px-6">
                        <p className="text-muted-foreground">{tDialog('deleteConfirm')}</p>
                    </DialogBody>
                    <DialogFooter className="px-6 py-4 border-t gap-2">
                        <Button variant="outline" onClick={() => setDeletingSession(null)} disabled={deleteSessionAction.isPending}>
                            {tDialog('cancel')}
                        </Button>
                        <Button variant="destructive" onClick={() => deleteSessionAction.run()} disabled={deleteSessionAction.isPending} className="px-8">
                            {deleteSessionAction.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {tPage('common.delete')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Aesthetic session sheet (create / view / edit) */}
            {canViewAesthetic && (
                <AestheticSessionSheet
                    open={aestheticSheet !== null}
                    onOpenChange={(open) => { if (!open) setAestheticSheet(null); }}
                    patientId={userId}
                    patientName={userName}
                    patientSex={patientSex}
                    sessionId={aestheticSheet?.sessionId ?? null}
                    doctorId={aestheticDefaults?.doctorId}
                    doctorName={aestheticDefaults?.doctorName}
                    appointmentId={aestheticDefaults?.appointmentId}
                    readOnly={!canManageAesthetic}
                    onChanged={reloadAestheticSessions}
                />
            )}

            <Dialog
                open={!!deletingAesthetic}
                onOpenChange={(next) => {
                    if (!next && deleteAestheticAction.isPending) return;
                    if (!next) setDeletingAesthetic(null);
                }}
            >
                <DialogContent maxWidth="sm">
                    <DialogHeader>
                        <DialogTitle>{tAesthetic('deleteDialog.title')}</DialogTitle>
                    </DialogHeader>
                    <DialogBody className="py-6 px-6">
                        <p className="text-muted-foreground">
                            {deletingAesthetic && tAesthetic('deleteDialog.description', { title: deletingAesthetic.title, date: formatDate(deletingAesthetic.date) })}
                        </p>
                    </DialogBody>
                    <DialogFooter className="px-6 py-4 border-t gap-2">
                        <Button variant="outline" onClick={() => setDeletingAesthetic(null)} disabled={deleteAestheticAction.isPending}>
                            {tDialog('cancel')}
                        </Button>
                        <Button variant="destructive" onClick={() => deleteAestheticAction.run()} disabled={deleteAestheticAction.isPending} className="px-8">
                            {deleteAestheticAction.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {tAesthetic('deleteDialog.confirm')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Periodontogram sheet (create / view / continue) */}
            {canViewPerio && (
                <PerioSessionSheet
                    open={perioSheet !== null}
                    onOpenChange={(open) => { if (!open) setPerioSheet(null); }}
                    patientId={userId}
                    patientName={userName}
                    examId={perioSheet?.examId ?? null}
                    initialStep={perioSheet?.compareWithId ? 'evolution' : undefined}
                    compareWithId={perioSheet?.compareWithId}
                    doctorId={aestheticDefaults?.doctorId}
                    doctorName={aestheticDefaults?.doctorName}
                    appointmentId={aestheticDefaults?.appointmentId}
                    readOnly={!canManagePerio}
                    onChanged={reloadPerioExams}
                />
            )}

            <Dialog
                open={!!deletingPerio}
                onOpenChange={(next) => {
                    if (!next && deletePerioAction.isPending) return;
                    if (!next) setDeletingPerio(null);
                }}
            >
                <DialogContent maxWidth="sm">
                    <DialogHeader>
                        <DialogTitle>{tPerio('timeline.deleteTitle')}</DialogTitle>
                    </DialogHeader>
                    <DialogBody className="py-6 px-6">
                        <p className="text-muted-foreground">
                            {deletingPerio && tPerio('timeline.deleteDescription', { date: formatDate(deletingPerio.date) })}
                        </p>
                    </DialogBody>
                    <DialogFooter className="px-6 py-4 border-t gap-2">
                        <Button variant="outline" onClick={() => setDeletingPerio(null)} disabled={deletePerioAction.isPending}>
                            {tDialog('cancel')}
                        </Button>
                        <Button variant="destructive" onClick={() => deletePerioAction.run()} disabled={deletePerioAction.isPending} className="px-8">
                            {deletePerioAction.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {tPerio('timeline.deleteConfirm')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Odontogram Create Sheet */}
            <ResizableSheet
                open={isOdontogramDialogOpen}
                onOpenChange={setIsOdontogramDialogOpen}
                defaultWidth={1240}
                minWidth={600}
                maxWidth={1800}
                storageKey="odontogram-create-sheet-width"
            >
                <div data-help-id={composeHelpId(helpScope, 'section', 'odontogram-create')} className="flex flex-col h-full">
                    <div className="flex min-h-[57px] shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b py-2.5 pl-6 pr-24">
                        <SheetTitle className="flex flex-1 items-center gap-2 text-base font-semibold">
                            <Smile className="h-4 w-4 text-purple-600 dark:text-purple-400 shrink-0" />
                            Nueva sesión — Odontograma
                        </SheetTitle>
                        <div ref={setOdontogramCreateHeader} className="flex items-center" />
                    </div>
                    <div className="flex-1 min-h-0 overflow-auto px-4 py-3">
                        {isOdontogramDialogOpen && (
                            <DentalRecordViewer
                                patientId={userId}
                                patientName={userName}
                                createMode
                                onSessionSaved={() => {
                                    setIsOdontogramDialogOpen(false);
                                    onRefreshAll?.(userId);
                                }}
                                onCancelCreate={() => setIsOdontogramDialogOpen(false)}
                                headerActionsTarget={odontogramCreateHeader}
                            />
                        )}
                    </div>
                </div>
            </ResizableSheet>

            {/* Appointment Panel */}
            {!readOnly && <AppointmentPanel
                open={isApptPanelOpen}
                onOpenChange={(open) => { setIsApptPanelOpen(open); if (!open) setApptPanelAppointment(null); }}
                appointment={apptPanelAppointment}
                linkedSession={apptPanelLinkedSessions[0] ?? null}
                isLoadingLinkedSession={isLoadingApptLinkedSessions}
                quoteOrder={null}
                quoteInvoices={[]}
                isLoadingQuoteInfo={false}
                onStatusChange={handleApptStatusChange}
                onRequestCustomCancellation={(appt) => setPendingCancellation(appt)}
                onBillingSuccess={handleBillingSuccess}
                hideBillingAction={isDoctorMode}
                hidePatientActions
                onEdit={onEditAppointment && !readOnly ? (appt) => { setIsApptPanelOpen(false); onEditAppointment(appt); } : undefined}
            />}
            <CancellationNoteDialog
                open={!!pendingCancellation}
                onOpenChange={(open) => { if (!open) setPendingCancellation(null); }}
                onConfirm={(note) => {
                    if (!pendingCancellation) return;
                    handleApptStatusChange(pendingCancellation, 'cancelled', { cancellation_reason: 'other', cancellation_note: note });
                    setPendingCancellation(null);
                }}
            />

            {/* Odontogram View Sheet */}
            <ResizableSheet
                open={isOdontogramViewerOpen}
                onOpenChange={setIsOdontogramViewerOpen}
                defaultWidth={1240}
                minWidth={600}
                maxWidth={1800}
                storageKey="odontogram-view-sheet-width"
            >
                <div className="flex flex-col h-full">
                    <div className="flex min-h-[57px] shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b py-2.5 pl-6 pr-24">
                        <SheetTitle className="flex flex-1 items-center gap-2 text-base font-semibold">
                            <Smile className="h-4 w-4 text-purple-600 dark:text-purple-400 shrink-0" />
                            Odontograma
                        </SheetTitle>
                        <div ref={setOdontogramViewHeader} className="flex items-center" />
                    </div>
                    <div className="flex-1 min-h-0 overflow-auto px-4 py-3">
                        {isOdontogramViewerOpen && (
                            <DentalRecordViewer
                                patientId={userId}
                                patientName={userName}
                                onSessionSaved={() => {
                                    setIsOdontogramViewerOpen(false);
                                    onRefreshAll?.(userId);
                                }}
                                blockNewSession={readOnly}
                                blockNewSessionMessage={readOnly ? t('readOnlyMessage') : undefined}
                                headerActionsTarget={odontogramViewHeader}
                                initialSessionId={odontogramViewerSessionId}
                            />
                        )}
                    </div>
                </div>
            </ResizableSheet>

            {/* Attachment Viewer Modal */}
            <Dialog open={!!viewingAttachment} onOpenChange={(open) => !open && setViewingAttachment(null)}>
                <DialogContent maxWidth="4xl" className="h-[90vh] flex flex-col p-0">
                    <DialogHeader>
                        <DialogTitle>{viewingAttachment?.name}</DialogTitle>
                    </DialogHeader>
                    <DialogBody className="p-0 overflow-hidden flex-1 flex flex-col relative">
                        {isLoadingAttachment ? (
                            <div className="flex-1 flex flex-col items-center justify-center h-full gap-3">
                                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                <p className="text-sm text-muted-foreground">Cargando documento...</p>
                            </div>
                        ) : attachmentContent ? (
                            viewingAttachment?.mimeType?.startsWith('image/') || viewingAttachment?.name?.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                                <ImageViewerWithControls
                                    src={attachmentContent}
                                    alt={viewingAttachment?.name || 'Document'}
                                />
                            ) : (
                                <iframe
                                    src={attachmentContent}
                                    className="w-full h-full"
                                    title={viewingAttachment?.name}
                                />
                            )
                        ) : (
                            <div className="flex-1 flex flex-col items-center justify-center h-full">
                                <p className="text-muted-foreground">No hay contenido disponible</p>
                            </div>
                        )}
                    </DialogBody>
                </DialogContent>
            </Dialog>
        </div>
    );
}



// Document Viewer Modal Component
interface DocumentViewerModalProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    document: { id: string; name: string; mimeType?: string } | null;
    documentContent: string | null;
    isLoadingDocument?: boolean;
    onLoadDocument: (doc: { id: string; name: string; mimeType?: string }) => void;
}

function DocumentViewerModal({ isOpen, onOpenChange, document, documentContent, isLoadingDocument, onLoadDocument }: DocumentViewerModalProps) {
    const [zoom, setZoom] = React.useState(1);
    const [position, setPosition] = React.useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = React.useState(false);
    const [dragStart, setDragStart] = React.useState({ x: 0, y: 0 });
    const imageRef = React.useRef<HTMLImageElement>(null);

    const handleMouseDown = (e: React.MouseEvent<HTMLImageElement>) => {
        if (!imageRef.current) return;
        e.preventDefault();
        setIsDragging(true);
        setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!isDragging || !imageRef.current) return;
        e.preventDefault();
        setPosition({
            x: e.clientX - dragStart.x,
            y: e.clientY - dragStart.y,
        });
    };

    const handleMouseUp = () => {
        setIsDragging(false);
    };

    const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
        e.preventDefault();
        const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
        setZoom((prev) => Math.max(0.1, Math.min(prev * zoomFactor, 5)));
    };

    React.useEffect(() => {
        if (isOpen && document) {
            onLoadDocument(document);
            setZoom(1);
            setPosition({ x: 0, y: 0 });
        }
    }, [isOpen, document]);

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent maxWidth="4xl" className="h-[90vh] flex flex-col p-0">
                <DialogHeader>
                    <DialogTitle>{document?.name}</DialogTitle>
                </DialogHeader>
                <DialogBody className="p-0 overflow-hidden flex-1 flex flex-col relative"
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseUp}
                    onWheel={handleWheel}
                >
                    {isLoadingDocument ? (
                        <div className="flex-1 flex flex-col items-center justify-center h-full gap-3">
                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                            <p className="text-sm text-muted-foreground">Cargando documento...</p>
                        </div>
                    ) : documentContent ? (
                        document?.mimeType?.startsWith('image/') || document?.name?.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                            <div className="flex-1 w-full h-full overflow-hidden flex items-center justify-center relative bg-muted/20">
                                <Image
                                    ref={imageRef}
                                    src={documentContent}
                                    alt={document?.name || 'Document'}
                                    fill
                                    className="object-contain cursor-grab transform-gpu"
                                    style={{ transform: `translate(${position.x}px, ${position.y}px) scale(${zoom})`, transition: isDragging ? 'none' : 'transform 0.1s ease-out' }}
                                    onMouseDown={handleMouseDown}
                                    unoptimized
                                />
                                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-background/80 p-2 rounded-lg backdrop-blur-sm">
                                    <Button variant="outline" size="icon" onClick={() => setZoom(prev => Math.max(prev - 0.2, 0.2))}><ZoomOut className="h-4 w-4" /></Button>
                                    <span className='text-sm font-medium w-16 text-center bg-transparent'>{(zoom * 100).toFixed(0)}%</span>
                                    <Button variant="outline" size="icon" onClick={() => setZoom(prev => Math.min(prev + 0.2, 5))}><ZoomIn className="h-4 w-4" /></Button>
                                    <Button variant="outline" size="icon" onClick={() => { setZoom(1); setPosition({ x: 0, y: 0 }); }}><RotateCcw className="h-4 w-4" /></Button>
                                </div>
                            </div>
                        ) : (
                            <iframe src={documentContent} className="h-full w-full border-0 flex-1" title={document?.name} />
                        )
                    ) : (
                        <div className="flex-1 flex items-center justify-center h-full">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    )}
                </DialogBody>
            </DialogContent>
        </Dialog>
    );
}

// Enhanced Documents Gallery with thumbnails and viewer
type GalleryItem = ({ origin: 'document' } & ClinicDocument) | ({ origin: 'session' } & SessionAttachmentDocument);

interface EnhancedDocumentsGalleryProps {
    documents: GalleryItem[];
    isLoading: boolean;
    userId: string;
    uploadDocument: (userId: string, file: File) => Promise<void>;
    deleteDocument: (userId: string, docId: string) => Promise<void>;
    getDocumentContent: (userId: string, docId: string) => Promise<Blob>;
    getSessionAttachment: (sessionId: string, attachmentId: string) => Promise<Blob>;
    createTrigger?: number;
    readOnly?: boolean;
}

function EnhancedDocumentsGallery({ documents, isLoading, userId, uploadDocument, deleteDocument, getDocumentContent, getSessionAttachment, createTrigger = 0, readOnly = false }: EnhancedDocumentsGalleryProps) {
    const t = useTranslations('ClinicHistoryPage');
    const helpScope = useHelpScope();
    const { toast } = useToast();
    const [isUploadDialogOpen, setIsUploadDialogOpen] = React.useState(false);
    const [uploadFile, setUploadFile] = React.useState<File | null>(null);
    const [isUploading, setIsUploading] = React.useState(false);

    React.useEffect(() => {
        if (createTrigger > 0) {
            setIsUploadDialogOpen(true);
        }
    }, [createTrigger]); // eslint-disable-line react-hooks/exhaustive-deps
    const [isDragOver, setIsDragOver] = React.useState(false);
    const [selectedDocument, setSelectedDocument] = React.useState<{ id: string; name: string; mimeType?: string } | null>(null);
    const [documentContent, setDocumentContent] = React.useState<string | null>(null);
    const [isViewerOpen, setIsViewerOpen] = React.useState(false);
    const [isLoadingDocument, setIsLoadingDocument] = React.useState(false);
    const [deletingDocument, setDeletingDocument] = React.useState<{ id: string; name: string } | null>(null);

    const handleUpload = async () => {
        if (!uploadFile || !userId) return;
        setIsUploading(true);
        try {
            await uploadDocument(userId, uploadFile);
            toast({ title: t('documents.uploadSuccess') });
            setIsUploadDialogOpen(false);
            setUploadFile(null);
        } catch (error) {
            toast({ title: t('documents.uploadError'), variant: 'destructive' });
        } finally {
            setIsUploading(false);
        }
    };

    const handleDelete = (doc: { id: string; nombre?: string; name?: string }) => {
        setDeletingDocument({ id: doc.id, name: doc.nombre || doc.name || 'Document' });
    };

    const confirmDeleteDocument = async () => {
        if (!deletingDocument || !userId) return;
        try {
            await deleteDocument(userId, deletingDocument.id);
            toast({ title: t('documents.deleteSuccess') });
        } catch (error) {
            toast({ title: t('documents.deleteError'), variant: 'destructive' });
        } finally {
            setDeletingDocument(null);
        }
    };

    const handleViewDocument = async (doc: GalleryItem) => {
        setSelectedDocument({
            id: doc.id,
            name: doc.nombre || 'Document',
            mimeType: doc.mimeType || ''
        });
        setIsViewerOpen(true);
        setDocumentContent(null);
        setIsLoadingDocument(true);
        try {
            const blob = doc.origin === 'session'
                ? await getSessionAttachment(doc.sesion_id, doc.id)
                : await getDocumentContent(userId, doc.id);
            const url = URL.createObjectURL(blob);
            setDocumentContent(url);
        } catch (error) {
            toast({ variant: 'destructive', title: 'Error', description: "Could not load document." });
            setIsViewerOpen(false);
        } finally {
            setIsLoadingDocument(false);
        }
    };

    const formatDate = (dateString: string | null | undefined) => {
        if (!dateString) return '';
        try {
            const [y, m, d] = dateString.split('T')[0].split('-');
            return format(new Date(Number(y), Number(m) - 1, Number(d)), 'PP');
        } catch {
            return '';
        }
    };

    const isImageFile = (filename: string) => {
        return filename?.match(/\.(jpg|jpeg|png|gif|webp)$/i);
    };

    if (isLoading) {
        return (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
            </div>
        );
    }

    return (
        <>
            <div data-help-id={composeHelpId(helpScope, 'section', 'documents')} className="bg-card text-card-foreground rounded-xl shadow-sm p-3 sm:p-6 border-0 w-full min-w-0">
                <div className="flex items-center justify-between mb-4 gap-2">
                    <h3 className="text-xl font-bold text-card-foreground">{t('tabs.documents')}</h3>
                    {!readOnly && (
                        <Button data-help-id={composeHelpId(helpScope, 'btn', 'documents-add')} onClick={() => setIsUploadDialogOpen(true)} variant="outline" size="sm">
                            <Upload className="h-4 w-4 sm:mr-2" />
                            <span className="hidden sm:inline">{t('documents.add')}</span>
                        </Button>
                    )}
                </div>

                {isLoading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {[...Array(4)].map((_, i) => <Skeleton className="h-48 w-full" key={i} />)}
                    </div>
                ) : documents.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {documents.map((doc, idx) => {
                            const docName = doc.nombre || 'Document';
                            const isSession = doc.origin === 'session';
                            return (
                                <Card key={`${doc.origin}-${doc.id}-${idx}`} className="overflow-hidden">
                                    <CardContent className="p-0 flex flex-col justify-between h-full">
                                        <div className="relative aspect-video w-full bg-muted cursor-pointer group" onClick={() => handleViewDocument(doc)}>
                                            {doc.thumbnail_url ? (
                                                <Image
                                                    src={doc.thumbnail_url}
                                                    alt={docName}
                                                    fill
                                                    className="object-cover"
                                                    unoptimized
                                                    onError={(e) => {
                                                        (e.target as HTMLImageElement).style.display = 'none';
                                                    }}
                                                />
                                            ) : (
                                                <div className="flex items-center justify-center h-full">
                                                    <FileText className="h-10 w-10 text-muted-foreground" />
                                                </div>
                                            )}
                                            <Badge
                                                variant={isSession ? 'secondary' : 'outline'}
                                                className="absolute left-2 top-2 pointer-events-none bg-background/90"
                                            >
                                                {isSession
                                                    ? t('documents.sessionBadge', { date: formatDate(doc.fecha_sesion) })
                                                    : t('documents.documentBadge')}
                                            </Badge>
                                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                <Eye className="h-6 w-6 text-white" />
                                            </div>
                                        </div>
                                        <div className="p-3">
                                            <p className="font-semibold text-sm truncate leading-tight" title={docName}>{docName}</p>
                                            <p className="text-xs text-muted-foreground mt-1">{doc.mimeType || ''}</p>
                                        </div>
                                        <div className="flex justify-end p-1 pt-0">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8">
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent>
                                                    {isSession || readOnly ? (
                                                        <DropdownMenuItem onClick={() => handleViewDocument(doc)}>
                                                            <Eye className="mr-2 h-4 w-4" />
                                                            {t('documents.view')}
                                                        </DropdownMenuItem>
                                                    ) : (
                                                        <DropdownMenuItem onClick={() => handleDelete(doc)} className="text-destructive">
                                                            <Trash2 className="mr-2 h-4 w-4" />
                                                            {t('documents.delete') || 'Delete'}
                                                        </DropdownMenuItem>
                                                    )}
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center h-48 text-muted-foreground border-2 border-dashed rounded-xl gap-3">
                        <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center">
                            <FolderArchive className="w-7 h-7 text-muted-foreground" />
                        </div>
                        <p className="text-sm">{t('documents.noDocuments')}</p>
                        {!readOnly && (
                            <Button size="sm" variant="outline" onClick={() => setIsUploadDialogOpen(true)}>
                                <Plus className="w-3 h-3 mr-1" />
                                {t('documents.add')}
                            </Button>
                        )}
                    </div>
                )}
            </div>

            {/* Upload Dialog */}
            <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
                <DialogContent maxWidth="md">
                    <DialogHeader>
                        <DialogTitle>{t('documents.upload') || t('tabs.documents')}</DialogTitle>
                    </DialogHeader>
                    <DialogBody className="space-y-6 px-6 py-6">
                        <div
                            data-help-id={composeHelpId(helpScope, 'field', 'documents-file')}
                            className={cn(
                                "flex flex-col items-center justify-center h-48 border-2 border-dashed rounded-lg cursor-pointer transition-all hover:border-primary/50 hover:bg-accent/30",
                                isDragOver ? "border-primary bg-primary/10" : "border-muted-foreground/25"
                            )}
                            onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                            onDragLeave={() => setIsDragOver(false)}
                            onDrop={(e) => {
                                e.preventDefault();
                                setIsDragOver(false);
                                if (e.dataTransfer.files?.[0]) {
                                    setUploadFile(e.dataTransfer.files[0]);
                                }
                            }}
                            onClick={() => {
                                const input = document.getElementById('document-file-input');
                                if (input) input.click();
                            }}
                        >
                            {uploadFile ? (
                                <div className="flex flex-col items-center text-center p-4">
                                    <FileText className="w-12 h-12 mb-4 text-primary" />
                                    <p className="text-sm font-semibold truncate max-w-[250px]">{uploadFile.name}</p>
                                    <p className="text-xs text-muted-foreground mt-1">{(uploadFile.size / 1024).toFixed(1)} KB</p>
                                    <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setUploadFile(null); }} className="mt-4 text-destructive hover:text-destructive hover:bg-destructive/10">
                                        <X className="w-4 h-4 mr-2" /> {t('common.cancel') || 'Remove'}
                                    </Button>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center text-muted-foreground p-4">
                                    <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                                        <Upload className="w-8 h-8" />
                                    </div>
                                    <div className="text-center">
                                        <p className="text-base font-medium text-foreground">{t('documentDragDropBold') || 'Click to upload'}</p>
                                        <p className="text-sm mt-1">{t('documentDragDropNormal') || 'or drag and drop'}</p>
                                        <p className="text-xs mt-2 opacity-70">{t('documentDragDropSubtext') || 'PDF, PNG, JPG or GIF (MAX. 10MB)'}</p>
                                    </div>
                                </div>
                            )}
                            <input
                                id="document-file-input"
                                type="file"
                                className="hidden"
                                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                                accept="image/*,.pdf,.doc,.docx"
                            />
                        </div>
                    </DialogBody>
                    <DialogFooter className="px-6 py-4 border-t gap-2">
                        <Button variant="outline" onClick={() => setIsUploadDialogOpen(false)}>
                            {t('common.cancel')}
                        </Button>
                        <Button data-help-id={composeHelpId(helpScope, 'btn', 'documents-upload')} onClick={handleUpload} disabled={!uploadFile || isUploading} className="px-8">
                            {isUploading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            {t('common.save')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Document Viewer Modal */}
            <DocumentViewerModal
                isOpen={isViewerOpen}
                onOpenChange={setIsViewerOpen}
                document={selectedDocument}
                documentContent={documentContent}
                isLoadingDocument={isLoadingDocument}
                onLoadDocument={() => { }}
            />

            {/* Delete Confirmation Dialog */}
            <Dialog open={!!deletingDocument} onOpenChange={(open) => !open && setDeletingDocument(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{t('documents.delete')}</DialogTitle>
                    </DialogHeader>
                    <DialogBody className="py-4 px-1">
                        <p className="text-muted-foreground text-base">
                            {t('documents.confirmDelete')}
                        </p>
                    </DialogBody>
                    <DialogFooter className="gap-2">
                        <Button variant="outline" onClick={() => setDeletingDocument(null)}>
                            {t('common.cancel')}
                        </Button>
                        <Button variant="destructive" onClick={confirmDeleteDocument}>
                            <Trash2 className="h-4 w-4 mr-2" />
                            {t('documents.delete')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
