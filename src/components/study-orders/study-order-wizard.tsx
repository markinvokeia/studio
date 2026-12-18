'use client';

import * as React from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Check, CircleAlert, CircleCheck, ClipboardList, Images, ListChecks, Loader2, MessagesSquare, PanelLeft, PanelRightClose, Pencil, ScanText, Search, Send, TriangleAlert, UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DoctorSelector } from '@/components/ui/doctor-selector';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ResizableSheet, SheetDescription, SheetTitle } from '@/components/ui/resizable-sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { UserSelector } from '@/components/ui/user-selector';
import { DoctorCreateForm } from '@/components/config/doctor-create-dialog';
import { HelpScopeProvider } from '@/components/help/help-scope';
import { PatientInfoTab } from '@/components/patients/patient-info-tab';

import { OrderFilesPanel } from './order-files-panel';
import type { OrderFile, OrderFileLoader } from './order-file-gallery';
import { ReviewFlag } from './review-flag';
import { readMarksToReviewItems, REVIEW_TEXT_CLASSES, reviewFieldClass, reviewLevelOf } from './review-level';
import { OriginalsSplit } from './originals-split';
import { hasSource, ReviewActionsProvider, ReviewLocateProvider, useOriginalFocus } from './review-locate';
import { ReviewFieldEditor, type ReviewFieldEditorProps } from './review-field-editor';
import {
    EMPTY_FORM_VALUES, EMPTY_SELECTION, markValueKey as markValueKeyOf, mergeRead, valuesFromRead,
    type ReadableFormValues, type SelectionState,
} from './study-order-form-values';
import { PATIENT_STEP, resolveReviewTarget, resolveReviewTargets, type ReviewPatientField } from './review-targets';
import { StudyOrderChatter } from './study-order-chatter';
import { StudyOrderImageFields, STUDY_ORDER_IMAGE_SIDES, type PendingOrderImages } from './study-order-images';
import { StudyOrderPersonCard } from './study-order-person-card';
import { StudyOrderIssueList, sortIssues } from './study-order-issue-list';
import { StudyOrderReviewList, countPendingBlocking } from './study-order-review-list';
import type { StudyOrderPhotos } from './study-order-import-dialog';
import { useReviewItemActions, type ReviewItemActions } from './use-review-item-actions';
import { useStudyOrderDictation } from './use-study-order-dictation';
import { StudyOrderDictationBar, StudyOrderDictationButton } from './study-order-dictation-bar';
import type { DictationFormState } from './study-order-dictation-form';
import { StudyOrderSection } from './study-order-section';
import { StudyOrderStudySearch } from './study-order-study-search';
import {
    StudyOrderSummary, labelForDelivery, labelForModifier,
    type StudyOrderSummarySection,
} from './study-order-summary';

import { STUDY_ORDER_CHANNELS, STUDY_ORDERS_FEATURES } from '@/constants/study-order-status';
import { useOrderPhotoRead, type OrderPhotoReadResult } from '@/hooks/use-order-photo-read';
import type { StudyOrderReviewCommand } from '@/lib/voice/study-order-ai';
import { useStudyOrderChatterMode } from '@/hooks/use-study-order-chatter-source';
import { useToast } from '@/hooks/use-toast';
import { usePermissions } from '@/hooks/usePermissions';
import { usePatientView } from '@/stores/patient-view-store';
import { getErrorMessage } from '@/lib/error-utils';
import { cn } from '@/lib/utils';
import { fetchBookingSedes, type BookingSede } from '@/services/patient-booking';
import {
    deleteStudyOrderImage,
    fetchStudyOrder,
    fetchStudyOrderFormOptions,
    getStudyOrder,
    studyOrderImageLoader,
    submitStudyOrder,
    uploadStudyOrderImage,
    upsertStudyOrder,
    whatsappIntakeFileLoader,
} from '@/services/study-orders';
import { BUSINESS_CONFIG_PERMISSIONS, PATIENTS_PERMISSIONS, STUDY_ORDERS_PERMISSIONS } from '@/constants/permissions';
import type {
    StudyOrderCatalogService,
    StudyOrderChannel,
    StudyOrderFormOptions,
    StudyOrderImage,
    StudyOrderImageSide,
    StudyOrderOption,
    StudyOrderReviewItem,
    StudyOrderReviewStatus,
    StudyOrderSection as Section,
    StudyOrderUpsertPayload,
    User,
    WhatsappIntakeFile,
} from '@/lib/types';

/**
 * Alta y edición de una orden de estudio, como asistente paso a paso.
 *
 * Abre en un panel de ancho completo (el mismo `ResizableSheet` del Estado de
 * Cuenta) porque las 12 secciones de la orden no entran cómodas en un modal.
 *
 * El recorrido es: paciente → una pantalla por sección con contenido → resumen.
 * Sólo se muestran las secciones del formulario, en su orden original, y el
 * último paso deja ver todo lo pedido antes de guardar o enviar.
 */

export interface StudyOrderWizardProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Sin id = alta. Con id = edición de un borrador. */
    orderId?: string | null;
    orderNumber?: string | null;
    /** `created` = el borrador recién creado, para abrirlo. */
    onSaved?: (created?: { id: string; patientName: string }) => void;
    /**
     * Alta empezada por las fotos de la orden en papel: quedan como frente y dorso y se leen en segundo
     * plano. Lo leído completa lo que nadie tocó, con una marca roja o amarilla en cada dato que hay que
     * mirar. Nada se guarda hasta que la persona guarda. Tiene que ser estable mientras está abierto.
     */
    initialPhotos?: StudyOrderPhotos | null;
    /** Al abrir, marca lo primero que falta para confirmar ("Completar" en el diálogo de confirmar). */
    showMissing?: boolean;
}

/** Originales que se muestran al lado del formulario: los de WhatsApp o las fotos de la carga asistida. */
interface OriginalsSource {
    files: OrderFile[];
    load: OrderFileLoader;
}

const NO_FILES: OrderFile[] = [];
const NO_FILE_LOADER: OrderFileLoader = () => Promise.reject(new Error('No file'));

/** Id de una foto elegida en el navegador. Cambia con el archivo: al reemplazarlo, el visor no muestra el anterior. */
const localImageId = (side: StudyOrderImageSide, file: File) => `local:${side}:${file.name}:${file.size}:${file.lastModified}`;

/** Archivos de WhatsApp en la forma del panel de originales. */
const toOrderFiles = (files: WhatsappIntakeFile[]): OrderFile[] =>
    files.map((f) => ({ id: f.id, name: f.file_name, mimeType: f.mime_type }));

/** El panel de originales arranca abierto donde hay lugar para él al lado del formulario. */
const isWideScreen = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches;

/**
 * Chatter abierto o cerrado, recordado por navegador. Sin preferencia guardada arranca abierto
 * donde entra al lado del formulario (xl); más angosto tapa el formulario, así que arranca cerrado.
 */
const CHATTER_PREF_KEY = 'study-order-wizard-chatter';
const readChatterPref = (): boolean => {
    if (typeof window === 'undefined') return false;
    try {
        const saved = window.localStorage.getItem(CHATTER_PREF_KEY);
        if (saved === '1' || saved === '0') return saved === '1' && window.matchMedia('(min-width: 1280px)').matches;
    } catch { /* almacenamiento bloqueado: se usa el valor por defecto */ }
    return window.matchMedia('(min-width: 1280px)').matches;
};
const saveChatterPref = (open: boolean) => {
    try { window.localStorage.setItem(CHATTER_PREF_KEY, open ? '1' : '0'); } catch { /* sin almacenamiento: no se recuerda */ }
};

/** Datos obligatorios cuyo faltante frena el guardado (claves de `validation.*`). */
type MissingField = 'patientNameRequired' | 'patientRequired' | 'sedeRequired' | 'channelRequired' | 'frontRequired' | 'backRequired'
    | 'doctorRequired' | 'itemsRequired' | 'patientUnfinished' | 'doctorUnfinished';

/** Nombre corto de cada dato, para la lista de lo que falta. */
const MISSING_LABEL = {
    patientNameRequired: 'submitDialog.missing.patient',
    patientRequired: 'submitDialog.missing.patient',
    sedeRequired: 'submitDialog.missing.sede',
    channelRequired: 'submitDialog.missing.channel',
    frontRequired: 'submitDialog.missing.front',
    backRequired: 'submitDialog.missing.back',
    doctorRequired: 'wizard.missing.doctor',
    itemsRequired: 'submitDialog.missing.items',
    patientUnfinished: 'wizard.missing.patientUnfinished',
    doctorUnfinished: 'wizard.missing.doctorUnfinished',
} as const satisfies Record<MissingField, string>;

/** Los datos de la orden van de a dos por fila, según el ancho del formulario (no de la pantalla). */
const FIELD_GRID = 'grid items-start gap-x-5 gap-y-6 [@container_(min-width:36rem)]:grid-cols-2';
const FULL_ROW = '[@container_(min-width:36rem)]:col-span-2';
/** Paciente y doctor llevan botones al lado: con menos ancho van uno debajo del otro. */
const PERSON_ROW = '[@container_(min-width:36rem)_and_(max-width:47.99rem)]:col-span-2';

function toggleInGroup(
    current: Record<string, Record<string, string[]>>,
    outerKey: string,
    groupCode: string,
    code: string,
): Record<string, Record<string, string[]>> {
    const groups = current[outerKey] ?? {};
    const values = groups[groupCode] ?? [];
    const next = values.includes(code) ? values.filter((v) => v !== code) : [...values, code];
    return { ...current, [outerKey]: { ...groups, [groupCode]: next } };
}

/** Un paso del asistente: la portada del paciente, cada sección, y el resumen. */
type Step =
    | { kind: 'patient' }
    | { kind: 'section'; section: Section }
    | { kind: 'review' };

export function StudyOrderWizard({
    open,
    onOpenChange,
    orderId,
    orderNumber,
    onSaved,
    initialPhotos = null,
    showMissing = false,
}: StudyOrderWizardProps) {
    const t = useTranslations('StudyOrdersPage');
    const tDiscard = useTranslations('ConfirmCloseDialog');
    const { toast } = useToast();
    const { hasPermission, hasAllPermissions } = usePermissions();
    // Quien puede crear órdenes para otros (recepción, administración) elige el doctor derivador
    // o la deja sin doctor. Sin el permiso la orden es siempre de quien la crea (el doctor).
    const canChooseDoctor = hasPermission(STUDY_ORDERS_PERMISSIONS.CREATE_FOR_DOCTOR);
    // Alta del paciente o del doctor dentro de su tarjeta, con lo leído de la orden ya cargado y la
    // foto a la vista.
    const canCreatePatient = hasPermission(PATIENTS_PERMISSIONS.CREATE);
    const canCreateDoctor = hasPermission(BUSINESS_CONFIG_PERMISSIONS.DOCTORS_CREATE);
    const [createPatient, setCreatePatient] = React.useState<{ open: boolean; name: string; document: string; phone: string; email: string }>(
        { open: false, name: '', document: '', phone: '', email: '' },
    );
    const [createDoctor, setCreateDoctor] = React.useState<{ open: boolean; name: string }>({ open: false, name: '' });
    /** Se está buscando a alguien: la tarjeta muestra el buscador (también para cambiar al elegido). */
    const [searchingPatient, setSearchingPatient] = React.useState(false);
    const [searchingDoctor, setSearchingDoctor] = React.useState(false);
    /** Los datos del paciente guardados en la orden, a la vista para corregirlos. */
    const [editContact, setEditContact] = React.useState(false);
    /** Paciente al que ya se le abrieron solos (por tener datos dudosos). */
    const contactAutoOpenedRef = React.useRef('');
    /** Cambios sin guardar y guardado en curso de cada alta. */
    const patientFormRef = React.useRef({ dirty: false, saving: false });
    const doctorFormRef = React.useRef({ dirty: false, saving: false });
    const onPatientDirty = React.useCallback((dirty: boolean) => { patientFormRef.current.dirty = dirty; }, []);
    const onPatientSaving = React.useCallback((saving: boolean) => { patientFormRef.current.saving = saving; }, []);
    const onDoctorState = React.useCallback((state: { isDirty: boolean; isPending: boolean }) => {
        doctorFormRef.current = { dirty: state.isDirty, saving: state.isPending };
    }, []);
    /** Alta que se quiere cancelar, u orden que se quiere cerrar, con datos sin guardar: pide confirmación. */
    const [discardPrompt, setDiscardPrompt] = React.useState<'patient' | 'doctor' | 'order' | null>(null);
    const openPatientView = usePatientView((state) => state.open);
    const patientFormBoxRef = React.useRef<HTMLDivElement>(null);
    const doctorFormBoxRef = React.useRef<HTMLDivElement>(null);
    const isCreating = !orderId;

    const [options, setOptions] = React.useState<StudyOrderFormOptions | null>(null);
    const [sedes, setSedes] = React.useState<BookingSede[]>([]);
    const [isLoading, setIsLoading] = React.useState(true);
    /** No se pudo leer el catálogo o el borrador: sin eso no hay formulario que completar ni guardar. */
    const [loadError, setLoadError] = React.useState<string | null>(null);
    const [loadAttempt, setLoadAttempt] = React.useState(0);
    const [isSaving, setIsSaving] = React.useState(false);
    /** Sección a la vista: la marca el riel, la cuenta el pie y desde ella navegan Atrás/Siguiente. */
    const [activeIndex, setActiveIndex] = React.useState(0);
    const [confirmSubmit, setConfirmSubmit] = React.useState(false);
    /** Buscador de estudios desplegado, donde no entra en la cabecera. */
    const [isSearchOpen, setIsSearchOpen] = React.useState(false);
    // En mobile el riel es un cajón: ocupa toda la pantalla y tapa el contenido,
    // así que se cierra solo al elegir una sección.
    const [isRailOpen, setIsRailOpen] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);
    /** Falta de un dato que bloqueó el guardado: el aviso se va solo en cuanto se completa. */
    const [missing, setMissing] = React.useState<MissingField | null>(null);
    /** Se quiso confirmar con datos sin completar: se marcan todos a la vez, no de a uno. */
    const [markAllMissing, setMarkAllMissing] = React.useState(false);

    const [patientId, setPatientId] = React.useState('');
    const [patientName, setPatientName] = React.useState('');
    const [patientDocument, setPatientDocument] = React.useState('');
    const [patientPhone, setPatientPhone] = React.useState('');
    const [patientEmail, setPatientEmail] = React.useState('');
    /**
     * Qué campos vienen de la ficha del paciente y no de la mano del derivador.
     *
     * Hace falta para no arrastrar datos entre pacientes: si se elige a uno con
     * teléfono y después se cambia a otro que no tiene, el teléfono del primero
     * se quedaría en el formulario y terminaría guardado en la orden del
     * segundo. Al cambiar de paciente se limpia lo autocompletado y se rellena
     * con lo del nuevo.
     *
     * Lo que el derivador escribió a mano no se toca: si se tomó el trabajo de
     * cargar un teléfono que la ficha no tiene, es dato bueno.
     */
    const [autoFilled, setAutoFilled] = React.useState<Record<'document' | 'phone' | 'email', boolean>>({
        document: false, phone: false, email: false,
    });
    const markManual = React.useCallback((field: 'document' | 'phone' | 'email') => {
        setAutoFilled((prev) => (prev[field] ? { ...prev, [field]: false } : prev));
    }, []);
    const [sedeId, setSedeId] = React.useState('');
    const [isReloadingSedes, setIsReloadingSedes] = React.useState(false);
    /** Canal por el que llegó el pedido. Sin valor por defecto, para que sea un dato elegido. */
    const [channel, setChannel] = React.useState<StudyOrderChannel | ''>('');
    /** La orden en papel no tiene dorso, o ya está en el archivo del frente. */
    const [noBack, setNoBack] = React.useState(false);
    const [deliveryMethods, setDeliveryMethods] = React.useState<string[]>([]);
    const [clinicalNotes, setClinicalNotes] = React.useState('');
    const [texts, setTexts] = React.useState<Record<string, string>>({});
    const [loadedNumber, setLoadedNumber] = React.useState('');
    const [selection, setSelection] = React.useState<SelectionState>(EMPTY_SELECTION);

    // Doctor derivador (solo al crear y con permiso): uno del sistema o "sin doctor".
    const [doctorId, setDoctorId] = React.useState('');
    const [doctorName, setDoctorName] = React.useState('');
    const [withoutDoctor, setWithoutDoctor] = React.useState(false);
    /** Doctor tal como figura en el papel: texto de referencia, sin vincular a un usuario. */
    const [referringDoctorName, setReferringDoctorName] = React.useState('');
    /** Derivación de WhatsApp de la que sale la orden (al crear) o salió (al editar su borrador). */
    const [sourceIntakeId, setSourceIntakeId] = React.useState('');
    const [originals, setOriginals] = React.useState<OriginalsSource | null>(null);
    const [showOriginals, setShowOriginals] = React.useState(false);
    /** Chatter de la orden (mensajes, notas y bitácora): solo al editar, una orden que ya existe. */
    const [showChatter, setShowChatter] = React.useState(false);
    const [chatterKey, setChatterKey] = React.useState(0);
    /** NEXT_PUBLIC_STUDY_ORDER_CHATTER=off: sin botón ni panel. */
    const chatterMode = useStudyOrderChatterMode();
    const chatterEnabled = STUDY_ORDERS_FEATURES.chatter && chatterMode !== 'off';
    const toggleChatter = React.useCallback((open: boolean) => {
        setShowChatter(open);
        saveChatterPref(open);
    }, []);
    /**
     * Puntos que el agente de WhatsApp no tuvo claros (borrador creado al derivar). Se marcan desde
     * acá mismo, mirando los originales; los bloqueantes pendientes impiden enviar.
     */
    const [reviewItems, setReviewItems] = React.useState<StudyOrderReviewItem[]>([]);
    /** Orden del agente que este borrador reemplaza al enviarse (derivación por "la orden cambió"). */
    const [replacesOrderNumber, setReplacesOrderNumber] = React.useState<string | null>(null);
    /**
     * Alta desde la foto (carga asistida): `reviewItems` son las marcas de la lectura, locales (no
     * existen en el backend). Una marca pendiente se da por corregida en cuanto el dato cambia
     * respecto de lo leído (`readSnapshot`); las rojas pendientes impiden guardar.
     */
    const [fromPhoto, setFromPhoto] = React.useState(false);
    const [readSnapshot, setReadSnapshot] = React.useState<Record<string, string | null> | null>(null);
    /** Lo último que puso la lectura: lo que sigue igual no lo tocó nadie y otra lectura lo reemplaza. */
    const autoValuesRef = React.useRef<ReadableFormValues>(EMPTY_FORM_VALUES);
    const appliedReadRef = React.useRef<OrderPhotoReadResult | null>(null);
    /** Se quiso guardar con la lectura en curso: esperar o guardar sin ella. */
    const [readingPrompt, setReadingPrompt] = React.useState(false);
    /** Aviso de datos amarillos sin revisar antes de guardar: cuántos son (0 = cerrado). */
    const [doubtfulPrompt, setDoubtfulPrompt] = React.useState(0);
    /** Abre los originales en el lugar donde el asistente leyó el dato. Solo si hay originales. */
    const openOriginals = React.useCallback(() => setShowOriginals(true), []);
    /** Lo que la lectura de las fotos puede completar, como está ahora en el formulario. */
    const readableValues = React.useMemo<ReadableFormValues>(() => ({
        patient: { id: patientId, name: patientName, document: patientDocument, phone: patientPhone, email: patientEmail },
        doctor: { id: doctorId, name: doctorName, without: withoutDoctor, referringName: referringDoctorName },
        deliveryMethods,
        texts,
        selection,
    }), [patientId, patientName, patientDocument, patientPhone, patientEmail, doctorId, doctorName,
        withoutDoctor, referringDoctorName, deliveryMethods, texts, selection]);
    const markValueKey = React.useCallback(
        (item: StudyOrderReviewItem) => markValueKeyOf(item, options, readableValues),
        [options, readableValues],
    );

    /** Las marcas con su estado actual: en la carga asistida, la que cambió de valor ya está corregida. */
    const effectiveReviewItems = React.useMemo(() => {
        if (!fromPhoto || !readSnapshot) return reviewItems;
        return reviewItems.map((item) => {
            if (item.status !== 'pending') return item;
            const before = readSnapshot[item.id];
            if (before === null || before === undefined) return item;
            return markValueKey(item) !== before ? { ...item, status: 'corrected' as const } : item;
        });
    }, [fromPhoto, readSnapshot, reviewItems, markValueKey]);

    const blockingPending = countPendingBlocking(effectiveReviewItems);
    const {
        focus: originalFocus, focusItem, locate: locateOriginal, locateQuietly, clear: clearOriginalFocus, clearQuiet,
        navigation: focusNavigation, focusNextPending,
    } = useOriginalFocus(effectiveReviewItems, openOriginals);

    /**
     * Marcar las marcas de la lectura: en memoria, nada va al backend. Reabrir una toma el valor
     * actual como nuevo punto de partida (si no, quedaría "corregida" por haber cambiado).
     */
    const latestRef = React.useRef({ effectiveReviewItems, markValueKey, readableValues });
    React.useEffect(() => {
        latestRef.current = { effectiveReviewItems, markValueKey, readableValues };
    });
    const localReviewActions = React.useMemo<ReviewItemActions>(() => {
        const apply = (ids: string[], status: StudyOrderReviewStatus, note?: string) => {
            const { effectiveReviewItems: current, markValueKey: keyOf } = latestRef.current;
            setReviewItems((prev) => prev.map((i) => (ids.includes(i.id)
                ? { ...i, status, resolution_note: status === 'pending' ? null : note?.trim() || null }
                : i)));
            if (status === 'pending') {
                setReadSnapshot((prev) => {
                    if (!prev) return prev;
                    const next = { ...prev };
                    for (const item of current) if (ids.includes(item.id)) next[item.id] = keyOf(item);
                    return next;
                });
            }
            return {
                order_id: '',
                status,
                item_ids: ids,
                updated: ids.length,
                pending_blocking: current.filter((i) => i.blocking && (status === 'pending'
                    ? i.status === 'pending' || ids.includes(i.id)
                    : i.status === 'pending' && !ids.includes(i.id))).length,
            };
        };
        return {
            mark: async (item, status, note) => apply([item.id], status, note),
            markMany: async (ids, status, note) => apply(ids, status, note),
            isPending: () => false,
            hasPending: false,
        };
    }, []);

    /** Frente y dorso: lo guardado y lo elegido sin guardar. */
    const [images, setImages] = React.useState<StudyOrderImage[]>([]);
    const [pendingImages, setPendingImages] = React.useState<PendingOrderImages>({});
    const changeImage = React.useCallback((side: StudyOrderImageSide, value: File | 'remove' | undefined) => {
        setPendingImages((prev) => ({ ...prev, [side]: value }));
        if (side === 'back' && value instanceof File) setNoBack(false);
    }, []);
    /**
     * Orden creada cuyas imágenes no terminaron de subir: reintentar guarda sobre esta, sin
     * duplicarla, y al cerrar se abre igual.
     */
    const [createdId, setCreatedId] = React.useState<string | null>(null);
    /**
     * Cargada por la clínica a mano: exige paciente con ficha; sede, canal, frente, dorso (o la marca
     * de que no tiene) y el resto, al confirmar. Si la cita se agenda en otra sede, manda la de la cita.
     */
    const [createdByDoctor, setCreatedByDoctor] = React.useState(false);
    const isClinicOrder = canChooseDoctor && !sourceIntakeId && !createdByDoctor;

    // ── Lectura de las fotos en segundo plano ────────────────────────────────
    /** Solo en un alta: al editar un borrador los datos ya están cargados. Espeja los permisos del backend. */
    const canReadPhotos = STUDY_ORDERS_FEATURES.importOrder && isCreating && isClinicOrder && hasAllPermissions([
        STUDY_ORDERS_PERMISSIONS.CREATE,
        STUDY_ORDERS_PERMISSIONS.CREATE_FOR_DOCTOR,
        STUDY_ORDERS_PERMISSIONS.VIEW_ALL,
    ]);
    const pendingFront = pendingImages.front instanceof File ? pendingImages.front : null;
    const pendingBack = pendingImages.back instanceof File ? pendingImages.back : null;
    const photoReading = useOrderPhotoRead({
        enabled: open && canReadPhotos && !createdId && !loadError,
        front: pendingFront,
        back: pendingBack,
    });
    const cancelReading = photoReading.cancel;
    const readResult = photoReading.result;
    /** Cambia al aplicar cada lectura: lleva al resumen (ver más abajo). */
    const [revealSummaryTick, setRevealSummaryTick] = React.useState(0);
    React.useEffect(() => {
        if (!readResult || isLoading || !options || appliedReadRef.current === readResult) return;
        appliedReadRef.current = readResult;
        const { effectiveReviewItems: previousMarks, readableValues: current } = latestRef.current;
        const incoming = valuesFromRead(readResult.read, options);
        const next = mergeRead(current, autoValuesRef.current, incoming);
        autoValuesRef.current = incoming;

        setPatientId(next.patient.id);
        setPatientName(next.patient.name);
        setPatientDocument(next.patient.document);
        setPatientPhone(next.patient.phone);
        setPatientEmail(next.patient.email);
        // Lo que puso la lectura se reemplaza si después se elige otro paciente; lo escrito a mano, no.
        const isAuto = (field: 'document' | 'phone' | 'email', was: boolean) =>
            (next.patient[field] === current.patient[field] ? was : !!next.patient[field]);
        setAutoFilled((prev) => ({
            document: isAuto('document', prev.document),
            phone: isAuto('phone', prev.phone),
            email: isAuto('email', prev.email),
        }));
        setDoctorId(next.doctor.id);
        setDoctorName(next.doctor.name);
        setDeliveryMethods(next.deliveryMethods);
        setTexts(next.texts);
        setSelection(next.selection);

        const { front, back } = readResult;
        const fileIds: Record<string, string> = {
            front: localImageId('front', front),
            ...(back ? { back: localImageId('back', back) } : {}),
        };
        const marks = readMarksToReviewItems(readResult.read.marks).map((item) => {
            // Lo que ya se revisó en una lectura anterior y se volvió a leer igual no se pregunta de nuevo.
            const reviewed = item.status === 'pending' ? previousMarks.find((m) => m.status !== 'pending'
                && m.level !== 'ok' && m.field === item.field && m.label === item.label && m.value_read === item.value_read) : undefined;
            const fileId = item.source?.attachment_id ? fileIds[item.source.attachment_id] : undefined;
            return {
                ...item,
                ...(reviewed ? { status: reviewed.status, resolution_note: reviewed.resolution_note } : {}),
                ...(fileId ? { source: { ...item.source, attachment_id: fileId } } : {}),
            };
        });
        setReviewItems(marks);
        // El punto de partida es lo leído: una marca sobre algo que se cargó a mano ya está corregida.
        setReadSnapshot(Object.fromEntries(marks.map((item) => [item.id, markValueKeyOf(item, options, incoming)])));
        setFromPhoto(true);
        setRevealSummaryTick((n) => n + 1);
    }, [readResult, isLoading, options]);
    // Sin el frente no hay de dónde mirar las marcas: se van con él. Los datos quedan.
    React.useEffect(() => {
        if (!fromPhoto || pendingFront || createdId) return;
        setFromPhoto(false);
        setReviewItems([]);
        setReadSnapshot(null);
        clearOriginalFocus();
    }, [fromPhoto, pendingFront, createdId, clearOriginalFocus]);

    const scrollRef = React.useRef<HTMLDivElement | null>(null);
    /** El mismo contenedor como estado, para que el seguimiento del scroll escuche al que esté montado. */
    const [scrollEl, setScrollEl] = React.useState<HTMLDivElement | null>(null);
    const setScrollContainer = React.useCallback((node: HTMLDivElement | null) => {
        scrollRef.current = node;
        setScrollEl(node);
    }, []);

    /** Carga asistida: marcas que todavía piden atención (rojas y amarillas). */
    const pendingMarks = React.useMemo(
        () => (fromPhoto ? effectiveReviewItems.filter((i) => i.status === 'pending' && i.level !== 'ok') : []),
        [fromPhoto, effectiveReviewItems],
    );
    const pendingErrorCount = pendingMarks.filter((i) => i.level === 'error').length;
    const pendingWarnCount = pendingMarks.length - pendingErrorCount;
    /** Última marca a la que se llevó con "Siguiente", para seguir desde ahí. */
    const lastMarkRef = React.useRef<HTMLElement | null>(null);
    /**
     * Lleva a la próxima marca pendiente (en el orden del formulario, después de la última visitada)
     * y abre su tarjeta, para revisar dato por dato sin buscar. `onlyErrors`: solo las rojas.
     */
    const goToNextMark = React.useCallback((onlyErrors = false) => {
        const root = scrollRef.current;
        if (!root) return;
        const ids = new Set(pendingMarks.filter((i) => !onlyErrors || i.level === 'error').map((i) => i.id));
        const flags = Array.from(root.querySelectorAll<HTMLElement>('[data-review-marks]'))
            .filter((el) => (el.dataset.reviewMarks ?? '').split(' ').some((id) => ids.has(id)));
        if (flags.length === 0) return;
        const last = lastMarkRef.current;
        const next = (last && root.contains(last)
            ? flags.find((el) => !!(last.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING))
            : undefined) ?? flags[0];
        lastMarkRef.current = next;
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        next.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
        next.focus({ preventScroll: true });
        // Después del scroll, para que la tarjeta se ubique junto al dato.
        window.setTimeout(() => next.click(), reduceMotion ? 0 : 300);
    }, [pendingMarks]);
    /** Bloque de cada sección del documento y su entrada en el riel, por índice. */
    const sectionRefs = React.useRef<(HTMLElement | null)[]>([]);
    const railRef = React.useRef<HTMLElement | null>(null);
    const railItemRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
    /**
     * Mientras dura un scroll pedido (clic en el riel, Atrás/Siguiente) no se recalcula la sección
     * a la vista: el riel saltaría por cada sección intermedia y, si la elegida está cerca del final
     * y no llega arriba, terminaría marcando otra.
     */
    const spyLockRef = React.useRef({ locked: false, timer: 0 });
    const errorRef = React.useRef<HTMLParagraphElement>(null);
    /** Sube con cada error: lleva la vista hasta él aunque el texto sea el mismo de antes. */
    const [errorRevealTick, setErrorRevealTick] = React.useState(0);
    /** Bloqueo síncrono del guardado: el estado tarda un render y un doble clic duplicaría la orden. */
    const savingRef = React.useRef(false);
    /** Se guardó algo y el formulario sigue abierto (falló una imagen): al cerrar, quien lo abrió recarga. */
    const savedPartiallyRef = React.useRef(false);
    /** Contenido del formulario recién abierto o recién guardado: contra él se sabe si hay cambios. */
    const [baseline, setBaseline] = React.useState<string | null>(null);
    const needsBaselineRef = React.useRef(false);

    const resetForm = React.useCallback(() => {
        setAutoFilled({ document: false, phone: false, email: false });
        setPatientId(''); setPatientName(''); setPatientDocument('');
        setPatientPhone(''); setPatientEmail(''); setSedeId(''); setChannel(''); setNoBack(false);
        setDeliveryMethods([]); setClinicalNotes(''); setTexts({});
        setSelection({ ...EMPTY_SELECTION, services: new Map() });
        setLoadedNumber(''); setError(null); setMissing(null); setMarkAllMissing(false); setActiveIndex(0); setIsSearchOpen(false);
        setLoadError(null); setBaseline(null); needsBaselineRef.current = false;
        setDoctorId(''); setDoctorName(''); setWithoutDoctor(false); setReferringDoctorName('');
        setSourceIntakeId(''); setOriginals(null); setShowOriginals(false); clearOriginalFocus();
        setReviewItems([]); setReplacesOrderNumber(null);
        setFromPhoto(false); setReadSnapshot(null); setDoubtfulPrompt(0); setReadingPrompt(false);
        autoValuesRef.current = EMPTY_FORM_VALUES; appliedReadRef.current = null;
        setCreatePatient((prev) => ({ ...prev, open: false })); setCreateDoctor((prev) => ({ ...prev, open: false }));
        setSearchingPatient(false); setSearchingDoctor(false); setEditContact(false); contactAutoOpenedRef.current = ''; setDiscardPrompt(null);
        setCreatedByDoctor(false);
        setImages([]); setPendingImages({}); setCreatedId(null); savedPartiallyRef.current = false;
    }, [clearOriginalFocus]);

    React.useEffect(() => {
        if (!open) return;
        let cancelled = false;
        setIsLoading(true);
        resetForm();
        if (!orderId && initialPhotos) {
            setPendingImages({ front: initialPhotos.front, ...(initialPhotos.back ? { back: initialPhotos.back } : {}) });
        }
        setShowChatter(!!orderId && readChatterPref());

        void (async () => {
            // Si el borrador no se puede leer no se abre el formulario: vacío, guardarlo lo pisaría.
            const loaded = await Promise.all([
                fetchStudyOrderFormOptions(),
                fetchBookingSedes(),
                orderId ? fetchStudyOrder(orderId) : null,
            ]).catch((err: unknown) => {
                if (!cancelled) {
                    setLoadError(getErrorMessage(err));
                    setIsLoading(false);
                }
                return null;
            });
            if (cancelled || !loaded) return;
            const [formOptions, sedeList, order] = loaded;
            setOptions(formOptions);
            setSedes(sedeList);

            if (orderId) {
                if (order) {
                    setLoadedNumber(order.order_number);
                    setPatientId(order.patient_id ?? '');
                    setPatientName(order.patient_name);
                    setPatientDocument(order.patient_document ?? '');
                    setPatientPhone(order.patient_phone ?? '');
                    setPatientEmail(order.patient_email ?? '');
                    setSedeId(order.preferred_sede_id ?? '');
                    setChannel(order.channel ?? '');
                    setNoBack(order.has_no_back === true);
                    setDeliveryMethods(order.delivery_methods ?? []);
                    setClinicalNotes(order.clinical_notes ?? '');
                    setTexts(order.texts ?? {});

                    const services = new Map<string, StudyOrderCatalogService>();
                    const itemModifiers: Record<string, Record<string, string[]>> = {};
                    const itemNotes: Record<string, string> = {};
                    for (const item of order.items) {
                        services.set(item.service_id, {
                            id: item.service_id,
                            name: item.service_name,
                            section_code: item.section_code,
                        });
                        if (item.modifiers) itemModifiers[item.service_id] = item.modifiers;
                        if (item.notes) itemNotes[item.service_id] = item.notes;
                    }
                    setSelection({
                        services, itemModifiers, itemNotes,
                        sectionModifiers: order.section_modifiers ?? {},
                        teeth: order.regions ?? {},
                    });
                    // Borrador que salió de una derivación de WhatsApp: los originales siguen a mano.
                    setImages(order.images ?? []);
                    setCreatedByDoctor(order.created_by_doctor === true);
                    setDoctorId(order.doctor_id ?? '');
                    setDoctorName(order.doctor_name ?? '');
                    setWithoutDoctor(!order.doctor_id && !!order.referring_doctor_name);
                    setReferringDoctorName(order.referring_doctor_name ?? '');
                    setSourceIntakeId(order.source_intake_id ?? '');
                    setReviewItems(order.review_items ?? []);
                    setReplacesOrderNumber(order.whatsapp?.replaces_order_number ?? null);
                    if (order.whatsapp && order.whatsapp.files.length > 0) {
                        setOriginals({
                            files: toOrderFiles(order.whatsapp.files),
                            load: whatsappIntakeFileLoader(order.whatsapp.intake_id),
                        });
                        setShowOriginals(isWideScreen());
                    }
                }
            }
            needsBaselineRef.current = true;
            setIsLoading(false);
        })();

        return () => { cancelled = true; };
    }, [open, orderId, initialPhotos, resetForm, loadAttempt]);

    /** Todo lo que la persona puede cambiar, menos las imágenes (esas se comparan por su cuenta). */
    const formContent = React.useMemo(() => JSON.stringify([
        patientId, patientName, patientDocument, patientPhone, patientEmail, sedeId, channel, noBack,
        [...deliveryMethods].sort(), clinicalNotes,
        Object.entries(texts).filter(([, value]) => value.trim()).sort(([a], [b]) => a.localeCompare(b)),
        [...selection.services.keys()].sort(), selection.itemModifiers, selection.itemNotes,
        selection.sectionModifiers, selection.teeth,
        doctorId, withoutDoctor, referringDoctorName,
    ]), [patientId, patientName, patientDocument, patientPhone, patientEmail, sedeId, channel, noBack,
        deliveryMethods, clinicalNotes, texts, selection, doctorId, withoutDoctor, referringDoctorName]);
    React.useEffect(() => {
        if (!needsBaselineRef.current || isLoading) return;
        needsBaselineRef.current = false;
        setBaseline(formContent);
    }, [isLoading, formContent]);
    /** Hay algo que se perdería al cerrar. Lo leído de una foto todavía no está guardado en ningún lado. */
    const isDirty = open && !isLoading && baseline !== null
        && (baseline !== formContent || Object.values(pendingImages).some(Boolean) || (fromPhoto && !createdId));
    const hasUnsavedChanges = React.useCallback(
        () => isDirty
            || (createPatient.open && patientFormRef.current.dirty)
            || (createDoctor.open && doctorFormRef.current.dirty),
        [isDirty, createPatient.open, createDoctor.open],
    );

    // Recargar o cerrar la pestaña: el navegador pide confirmación.
    React.useEffect(() => {
        if (!open) return;
        const onBeforeUnload = (event: BeforeUnloadEvent) => {
            if (hasUnsavedChanges() || savingRef.current) event.preventDefault();
        };
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [open, hasUnsavedChanges]);

    /** Cada punto pendiente, en su paso y sobre el elemento donde está el dato. */
    const reviewTargets = React.useMemo(() => resolveReviewTargets(effectiveReviewItems, options, fromPhoto), [effectiveReviewItems, options, fromPhoto]);
    const deliveryFlagClass = reviewFieldClass(reviewTargets.patientFields.get('delivery'));
    /** Carga asistida: el doctor tal como figura en el papel (para elegirlo o registrarlo). */
    const doctorOnOrder = fromPhoto
        ? reviewTargets.patientFields.get('doctor')?.find((i) => i.value_read)?.value_read ?? ''
        : '';
    const pendingReviewItems = React.useMemo(
        () => effectiveReviewItems.filter((i) => i.status === 'pending'),
        [effectiveReviewItems],
    );

    /** Tras marcar un punto se relee solo la revisión: lo que se editó en el formulario no se pisa. */
    const reloadReviewItems = React.useCallback(async () => {
        if (!orderId) return;
        const fresh = await getStudyOrder(orderId);
        if (fresh) setReviewItems(fresh.review_items ?? []);
        // Marcar un punto deja un evento en la bitácora: el chatter lo muestra.
        setChatterKey((k) => k + 1);
    }, [orderId]);

    /**
     * Sin originales de WhatsApp ni fotos de una lectura, el frente y el dorso de la orden (lo
     * recién elegido o lo ya guardado) se ven igual al lado del formulario: es de donde se copian
     * los datos. Lo elegido se muestra desde el navegador; lo guardado se pide al servidor.
     */
    const imageOriginals = React.useMemo<OriginalsSource | null>(() => {
        const savedOrderId = orderId ?? createdId ?? '';
        const files: OrderFile[] = [];
        const local: Record<string, File> = {};
        for (const side of STUDY_ORDER_IMAGE_SIDES) {
            const pending = pendingImages[side];
            if (pending instanceof File) {
                const id = localImageId(side, pending);
                local[id] = pending;
                files.push({ id, name: pending.name, mimeType: pending.type });
                continue;
            }
            if (pending === 'remove') continue;
            const saved = images.find((image) => image.side === side);
            if (saved && savedOrderId) files.push({ id: saved.id, name: saved.file_name, mimeType: saved.mime_type });
        }
        if (files.length === 0) return null;
        const remote = savedOrderId ? studyOrderImageLoader(savedOrderId) : null;
        const load: OrderFileLoader = async (id, signal) => {
            if (local[id]) return local[id];
            if (!remote) throw new Error('not found');
            return remote(id, signal);
        };
        return { files, load };
    }, [pendingImages, images, orderId, createdId]);
    const panelOriginals = originals ?? imageOriginals;
    /** El panel muestra las imágenes de la orden (no originales de WhatsApp): se rotula como fotos. */
    const panelShowsPhotos = !originals && !!imageOriginals;

    /** Qué archivo tiene que mostrar el visor (recién cargado o elegido desde «Orden en papel»). */
    const [viewerSelect, setViewerSelect] = React.useState<{ fileId: string; key: number } | null>(null);
    /** Muestra una cara de la orden en el visor de al lado (lo abre si estaba oculto). */
    const showImageSide = React.useCallback((side: StudyOrderImageSide) => {
        const pending = pendingImages[side];
        const fileId = pending instanceof File
            ? localImageId(side, pending)
            : images.find((image) => image.side === side)?.id;
        if (!fileId) return;
        setViewerSelect({ fileId, key: Date.now() });
        setShowOriginals(true);
    }, [pendingImages, images]);
    // Cada foto recién cargada se ve enseguida en el visor, donde entra al lado del formulario.
    const previousPendingRef = React.useRef<PendingOrderImages>({});
    React.useEffect(() => {
        const previous = previousPendingRef.current;
        previousPendingRef.current = pendingImages;
        if (originals) return;
        const added = STUDY_ORDER_IMAGE_SIDES.find((side) => {
            const value = pendingImages[side];
            return value instanceof File && value !== previous[side];
        });
        const file = added ? pendingImages[added] : undefined;
        if (!added || !(file instanceof File)) return;
        setViewerSelect({ fileId: localImageId(added, file), key: Date.now() });
        if (isWideScreen()) setShowOriginals(true);
    }, [pendingImages, originals]);

    // Al aparecer la primera imagen (se adjuntó o se abrió un borrador que ya la tenía), el panel
    // se abre solo donde entra al lado del formulario; en pantallas chicas queda la pestaña.
    const imageCount = imageOriginals?.files.length ?? 0;
    const previousImageCountRef = React.useRef(0);
    React.useEffect(() => {
        const previous = previousImageCountRef.current;
        previousImageCountRef.current = imageCount;
        if (!originals && previous === 0 && imageCount > 0) setShowOriginals(isWideScreen());
    }, [imageCount, originals]);

    const originalFiles = panelOriginals?.files ?? NO_FILES;
    const loadOriginal = panelOriginals?.load ?? NO_FILE_LOADER;

    /** Una sola instancia: la lista y la tarjeta sobre el original ven el mismo punto guardándose. */
    const reviewActions = useReviewItemActions(orderId ?? '', reloadReviewItems);
    /** Originales a pantalla entera: el riel de secciones también se aparta. */
    const [originalsMaximized, setOriginalsMaximized] = React.useState(false);

    // ── Índices del catálogo ─────────────────────────────────────────────────
    const modifiersBySection = React.useMemo(() => {
        const map = new Map<string, { service: StudyOrderOption[]; section: StudyOrderOption[] }>();
        for (const option of options?.modifiers ?? []) {
            const key = option.section_code ?? '';
            const bucket = map.get(key) ?? { service: [], section: [] };
            if (option.service_id) bucket.service.push(option);
            else bucket.section.push(option);
            map.set(key, bucket);
        }
        return map;
    }, [options]);

    const textsBySection = React.useMemo(() => {
        const map = new Map<string, StudyOrderOption[]>();
        for (const option of options?.texts ?? []) {
            if (!option.section_code) continue;
            const bucket = map.get(option.section_code) ?? [];
            bucket.push(option);
            map.set(option.section_code, bucket);
        }
        return map;
    }, [options]);

    const regionGroupBySection = React.useMemo(() => {
        const map = new Map<string, StudyOrderOption>();
        for (const group of options?.region_groups ?? []) {
            if (group.section_code) map.set(group.section_code, group);
        }
        return map;
    }, [options]);

    const selectedIdsBySection = React.useMemo(() => {
        const map = new Map<string, string[]>();
        for (const service of selection.services.values()) {
            const bucket = map.get(service.section_code) ?? [];
            bucket.push(service.id);
            map.set(service.section_code, bucket);
        }
        return map;
    }, [selection.services]);

    /**
     * La selección en curso, en la forma que entiende el resumen compartido.
     * Traducir acá los códigos a etiquetas es lo que permite que el asistente y
     * el detalle de la orden dibujen exactamente lo mismo desde datos distintos.
     */
    const summarySections = React.useMemo<StudyOrderSummarySection[]>(
        () => (options?.sections ?? []).map((section) => ({
            code: section.code,
            name: section.name,
            color: section.color,
            teeth: selection.teeth[section.code] ?? [],
            items: (selectedIdsBySection.get(section.code) ?? []).flatMap((id) => {
                const service = selection.services.get(id);
                if (!service) return [];
                return [{
                    id,
                    name: service.name,
                    modifiers: Object.values(selection.itemModifiers[id] ?? {}).flat()
                        .map((code) => labelForModifier(options, code)),
                    notes: selection.itemNotes[id],
                }];
            }),
        })),
        [options, selectedIdsBySection, selection.services, selection.itemModifiers, selection.itemNotes, selection.teeth],
    );

    const summaryTexts = React.useMemo(
        () => (options?.texts ?? [])
            .filter((option) => (texts[option.code] ?? '').trim())
            .map((option) => ({ label: option.label, value: texts[option.code] })),
        [options, texts],
    );

    /** Lo que la clínica completa en el primer paso y no es un estudio: sede, odontólogo y la orden en papel. */
    const summaryHeader = React.useMemo(() => {
        if (!isClinicOrder && !sedeId) return undefined;
        const sedeName = sedes.find((sede) => String(sede.id) === sedeId)?.name;
        const doctor = doctorName || referringDoctorName.trim()
            || (withoutDoctor ? t('form.withoutDoctor') : '');
        const imageName = (side: StudyOrderImageSide) => {
            const change = pendingImages[side];
            if (change instanceof File) return change.name;
            if (change === 'remove') return '';
            return images.find((image) => image.side === side)?.file_name ?? '';
        };
        const rows: Array<{ label: string; value: string }> = [
            { label: t('form.preferredSede'), value: sedeName ?? '' },
            ...(isClinicOrder ? [
                { label: t('channel.label'), value: channel ? t(`channel.${channel}`) : '' },
                { label: t('form.referringDoctor'), value: doctor },
                ...STUDY_ORDER_IMAGE_SIDES.map((side) => ({
                    label: t(`images.${side}`),
                    value: imageName(side) || (side === 'back' && noBack ? t('images.noBack') : ''),
                })),
            ] : []),
        ];
        return (
            <dl className="grid gap-3 sm:grid-cols-2">
                {rows.map((row) => (
                    <div key={row.label} className="min-w-0 space-y-0.5">
                        <dt className="text-xs text-muted-foreground">{row.label}</dt>
                        <dd className="truncate text-sm" title={row.value || undefined}>{row.value || '—'}</dd>
                    </div>
                ))}
            </dl>
        );
    }, [isClinicOrder, sedeId, sedes, channel, noBack, doctorName, referringDoctorName, withoutDoctor, pendingImages, images, t]);

    /** Sólo entran al recorrido las secciones que tienen algo para elegir. */
    const steps = React.useMemo<Step[]>(() => {
        const sectionSteps: Step[] = (options?.sections ?? [])
            .filter((section) => section.services.length > 0)
            .map((section) => ({ kind: 'section', section }));
        return [{ kind: 'patient' }, ...sectionSteps, { kind: 'review' }];
    }, [options]);

    const isFirst = activeIndex === 0;
    const isLast = activeIndex >= steps.length - 1;
    const totalSelected = selection.services.size;

    /** Suelta el bloqueo del seguimiento cuando el scroll pedido se detiene. */
    const releaseSpySoon = React.useCallback(() => {
        const lock = spyLockRef.current;
        window.clearTimeout(lock.timer);
        lock.timer = window.setTimeout(() => { lock.locked = false; }, 150);
    }, []);

    /** Lleva el documento hasta una sección: su título queda arriba. */
    const goTo = React.useCallback((index: number) => {
        const target = Math.max(0, Math.min(index, steps.length - 1));
        setActiveIndex(target);
        setIsRailOpen(false);
        const el = scrollRef.current;
        const node = sectionRefs.current[target];
        if (!el || !node) return;
        spyLockRef.current.locked = true;
        releaseSpySoon();
        const top = target === 0 ? 0 : node.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollTo({ top, behavior: reduceMotion ? 'auto' : 'smooth' });
    }, [steps.length, releaseSpySoon]);

    // Qué sección está a la vista: la última cuyo título ya pasó la parte de arriba. Al llegar al
    // final del documento es la última, aunque sea corta y su título no llegue arriba.
    React.useEffect(() => {
        const el = scrollEl;
        if (!el || isLoading) return;
        let frame = 0;
        const update = () => {
            frame = 0;
            const containerTop = el.getBoundingClientRect().top;
            const probe = Math.min(120, el.clientHeight / 3);
            let next = 0;
            if (el.scrollTop > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
                next = steps.length - 1;
            } else {
                sectionRefs.current.slice(0, steps.length).forEach((node, index) => {
                    if (node && node.getBoundingClientRect().top - containerTop <= probe) next = index;
                });
            }
            setActiveIndex(next);
        };
        const onScroll = () => {
            if (spyLockRef.current.locked) {
                releaseSpySoon();
                return;
            }
            if (!frame) frame = window.requestAnimationFrame(update);
        };
        el.addEventListener('scroll', onScroll, { passive: true });
        return () => {
            el.removeEventListener('scroll', onScroll);
            window.cancelAnimationFrame(frame);
        };
    }, [scrollEl, isLoading, steps.length, releaseSpySoon]);

    // El riel sigue al documento: la entrada marcada siempre queda a la vista.
    React.useEffect(() => {
        const nav = railRef.current;
        const item = railItemRefs.current[activeIndex];
        if (!nav || !item) return;
        const navBox = nav.getBoundingClientRect();
        const itemBox = item.getBoundingClientRect();
        if (itemBox.top < navBox.top) nav.scrollTop -= navBox.top - itemBox.top + 8;
        else if (itemBox.bottom > navBox.bottom) nav.scrollTop += itemBox.bottom - navBox.bottom + 8;
    }, [activeIndex]);

    const stepLabel = (step: Step) => step.kind === 'patient' ? t('form.orderSection')
        : step.kind === 'review' ? t('wizard.review')
            : step.section.name;

    // ── Lista de problemas ───────────────────────────────────────────────────
    /** Lo que falta corregir: las marcas de la lectura o los puntos a revisar de la orden guardada. */
    const issueItems = fromPhoto ? pendingMarks : pendingReviewItems;
    /** En qué sección del formulario está cada punto. */
    const issueGroups = React.useMemo(() => {
        const map = new Map<string, string>();
        for (const step of steps) {
            if (step.kind === 'review') continue;
            const key = step.kind === 'patient' ? PATIENT_STEP : step.section.code;
            const label = step.kind === 'patient' ? t('form.orderSection') : step.section.name;
            for (const item of reviewTargets.byStep.get(key) ?? []) map.set(item.id, label);
        }
        return map;
    }, [steps, reviewTargets, t]);
    const issueGroupOf = React.useCallback((item: StudyOrderReviewItem) => issueGroups.get(item.id) ?? null, [issueGroups]);
    /**
     * Ir a un problema. Si se sabe dónde se leyó, solo se muestra en el visor (zoom y tarjeta para
     * corregirlo ahí mismo): el formulario no se mueve. Si no, se va hasta su campo y se abre su marca.
     */
    const selectIssue = React.useCallback((item: StudyOrderReviewItem) => {
        setIsRailOpen(false);
        if (hasSource(item) && (originals || fromPhoto)) {
            locateOriginal(item);
            return;
        }
        const flag = scrollRef.current?.querySelector<HTMLElement>(`[data-review-marks~="${CSS.escape(item.id)}"]`) ?? null;
        if (!flag) return;
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        spyLockRef.current.locked = true;
        releaseSpySoon();
        flag.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
        lastMarkRef.current = flag;
        window.setTimeout(() => flag.click(), reduceMotion ? 0 : 300);
    }, [originals, fromPhoto, locateOriginal, releaseSpySoon]);

    // Terminada la lectura de las fotos, se va al resumen: ahí están todos los problemas juntos.
    React.useEffect(() => {
        if (revealSummaryTick === 0) return;
        // Un cuadro después: las secciones recién completadas ya tienen su alto.
        const frame = window.requestAnimationFrame(() => goTo(steps.length - 1));
        return () => window.cancelAnimationFrame(frame);
        // Solo al terminar cada lectura, no cuando cambian los pasos.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [revealSummaryTick]);

    // El aviso de un dato que falta puede quedar fuera de la vista (abajo del todo o en otro paso):
    // se lleva hasta el campo marcado —o hasta el aviso— y se le da el foco.
    React.useEffect(() => {
        if (errorRevealTick === 0) return;
        const frame = window.requestAnimationFrame(() => {
            const root = scrollRef.current;
            const field = missing ? root?.querySelector<HTMLElement>(`[data-missing-field="${missing}"]`) : null;
            const target = field ?? errorRef.current;
            // Si todavía dura el salto a otra sección, el riel tiene que volver a seguir al documento.
            spyLockRef.current.locked = false;
            target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            (field?.querySelector<HTMLElement>('button:not([disabled]), input:not([disabled]), textarea:not([disabled])') ?? field)
                ?.focus({ preventScroll: true });
        });
        return () => window.cancelAnimationFrame(frame);
        // Solo con cada error nuevo: no tiene que volver a moverse mientras se completa.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [errorRevealTick]);

    /**
     * El campo que bloqueó el guardado se pinta como los inválidos de los formularios (FormLabel /
     * FormControl / FormMessage): etiqueta y borde en rojo, y el aviso debajo.
     */
    const findMissing = (...keys: MissingField[]) => keys.find((key) => key === missing || (markAllMissing && missingToConfirm.includes(key)));
    const isMissing = (...keys: MissingField[]) => !!findMissing(...keys);
    const missingText = (...keys: MissingField[]) => {
        const key = findMissing(...keys);
        return key ? t(`validation.${key}`) : null;
    };
    const renderMissing = (...keys: MissingField[]) => isMissing(...keys)
        ? <p className="text-sm font-medium text-destructive" role="alert">{missingText(...keys)}</p>
        : null;

    // ── Handlers de selección ────────────────────────────────────────────────
    const handleToggleService = React.useCallback((service: StudyOrderCatalogService) => {
        setSelection((prev) => {
            const services = new Map(prev.services);
            if (services.has(service.id)) {
                services.delete(service.id);
                const { [service.id]: _mods, ...itemModifiers } = prev.itemModifiers;
                const { [service.id]: _note, ...itemNotes } = prev.itemNotes;
                return { ...prev, services, itemModifiers, itemNotes };
            }
            services.set(service.id, service);
            return { ...prev, services };
        });
    }, []);

    const handleToggleItemModifier = React.useCallback((serviceId: string, groupCode: string, code: string) => {
        setSelection((prev) => ({ ...prev, itemModifiers: toggleInGroup(prev.itemModifiers, serviceId, groupCode, code) }));
    }, []);

    const handleToggleSectionModifier = React.useCallback((sectionCode: string, groupCode: string, code: string) => {
        setSelection((prev) => ({ ...prev, sectionModifiers: toggleInGroup(prev.sectionModifiers, sectionCode, groupCode, code) }));
    }, []);

    const handleTeethChange = React.useCallback((sectionCode: string, teeth: string[]) => {
        setSelection((prev) => ({ ...prev, teeth: { ...prev.teeth, [sectionCode]: teeth } }));
    }, []);

    const handleItemNoteChange = React.useCallback((serviceId: string, note: string) => {
        setSelection((prev) => ({ ...prev, itemNotes: { ...prev.itemNotes, [serviceId]: note } }));
    }, []);

    const handleTextChange = React.useCallback((code: string, value: string) => {
        setTexts((prev) => ({ ...prev, [code]: value }));
    }, []);

    // ── Guardado ─────────────────────────────────────────────────────────────
    /** Queda una imagen de dorso al guardar: la elegida ahora, o la guardada si no se quita. */
    const hasBackImage = pendingImages.back instanceof File
        || (pendingImages.back !== 'remove' && images.some((image) => image.side === 'back'));

    const buildPayload = React.useCallback((): StudyOrderUpsertPayload => {
        let position = 0;
        const items = Array.from(selection.services.values()).map((service) => ({
            service_id: service.id,
            service_name: service.name,
            section_code: service.section_code,
            sort_order: position++,
            modifiers: selection.itemModifiers[service.id] ?? {},
            notes: selection.itemNotes[service.id] || undefined,
        }));

        return {
            id: orderId ?? createdId ?? undefined,
            patient_id: patientId || null,
            patient_name: patientName.trim(),
            patient_document: patientDocument.trim(),
            patient_email: patientEmail.trim(),
            patient_phone: patientPhone.trim(),
            regions: selection.teeth,
            section_modifiers: selection.sectionModifiers,
            texts,
            delivery_methods: deliveryMethods,
            clinical_notes: clinicalNotes.trim(),
            preferred_sede_id: sedeId || null,
            items,
            // Doctor derivador: se puede dejar para después. Sin él se manda explícito, para que la
            // orden no quede a nombre de quien la carga. Los borradores de WhatsApp o importados
            // conservan el suyo.
            ...(isClinicOrder
                ? {
                    ...(doctorId ? { doctor_id: doctorId } : { without_doctor: true }),
                    // 'portal' lo pone la base: no se manda y queda como está.
                    ...(channel === 'portal' ? {} : { channel }),
                    has_no_back: noBack && !hasBackImage,
                }
                : {}),
            ...(referringDoctorName.trim() ? { referring_doctor_name: referringDoctorName.trim() } : {}),
        };
    }, [orderId, createdId, patientId, patientName, patientDocument, patientEmail, patientPhone,
        selection, texts, deliveryMethods, clinicalNotes, sedeId, channel, noBack, hasBackImage,
        isClinicOrder, doctorId, referringDoctorName]);

    /** Qué datos obligatorios ya están: lo usa el guardado y, después, para retirar su aviso. */
    const missingFilled = React.useMemo<Record<MissingField, boolean>>(() => ({
        patientNameRequired: !!patientName.trim(),
        patientRequired: !!patientId,
        frontRequired: pendingImages.front instanceof File
            || (pendingImages.front !== 'remove' && images.some((image) => image.side === 'front')),
        backRequired: noBack || hasBackImage,
        sedeRequired: !!sedeId,
        channelRequired: !!channel,
        doctorRequired: !!doctorId || withoutDoctor || !!referringDoctorName.trim(),
        itemsRequired: totalSelected > 0,
        patientUnfinished: !createPatient.open,
        doctorUnfinished: !createDoctor.open,
    }), [createPatient.open, createDoctor.open, patientName, patientId, sedeId, channel, noBack, hasBackImage, pendingImages, images, doctorId, withoutDoctor, referringDoctorName, totalSelected]);

    React.useEffect(() => {
        if (missing && missingFilled[missing]) {
            setError(null);
            setMissing(null);
        }
    }, [missing, missingFilled]);

    /**
     * Lo que falta para guardar el borrador o, con `toSubmit`, para confirmar la orden; en el orden
     * del formulario.
     */
    const listMissing = React.useCallback((toSubmit: boolean): MissingField[] => {
        const required: MissingField[] = [];
        // Casi todo se puede dejar para después, pero no más allá de confirmar (el backend también lo
        // exige): el borrador se guarda incompleto.
        if (isClinicOrder && toSubmit) required.push('frontRequired', 'backRequired');
        // Un alta a medio cargar no se guarda con la orden: se perdería sin avisar.
        required.push('patientUnfinished');
        if (missingFilled.patientUnfinished) required.push(isClinicOrder ? 'patientRequired' : 'patientNameRequired');
        required.push('doctorUnfinished');
        if (isClinicOrder && toSubmit && missingFilled.doctorUnfinished) required.push('doctorRequired');
        if (isClinicOrder && toSubmit) required.push('sedeRequired', 'channelRequired');
        if (!isClinicOrder || toSubmit) required.push('itemsRequired');
        return required.filter((key) => !missingFilled[key]);
    }, [isClinicOrder, missingFilled]);
    const missingToConfirm = listMissing(true);
    /** Los que están en "Datos de la orden": todos menos los estudios. */
    const missingInPatientStep = missingToConfirm.filter((key) => key !== 'itemsRequired').length;

    /**
     * Estado de un paso, para pintar el riel de la izquierda.
     *
     *   done       verde  — la sección tiene al menos un estudio elegido; en los datos del paciente
     *                       y en el resumen, no falta nada para confirmar
     *   pending    ámbar  — empezado, pero le faltan datos para confirmar (el borrador se guarda igual)
     *   incomplete rojo   — hay datos huérfanos: piezas, modificadores o texto
     *                       cargados pero ningún estudio en esa sección. Es
     *                       decirle a la clínica dónde mirar sin decirle qué
     *                       hacer, y el backend guardaría la región sin línea.
     *   empty      gris   — todavía no se tocó
     */
    const stepState = (s: Step): 'done' | 'pending' | 'incomplete' | 'empty' => {
        if (s.kind !== 'section') {
            const left = s.kind === 'patient' ? missingInPatientStep : missingToConfirm.length;
            if (left === 0) return 'done';
            if (patientName.trim()) return 'pending';
            // Sólo se marca en rojo cuando ya hay algo pedido: si no, todo el
            // riel arrancaría en rojo apenas se abre el asistente.
            return totalSelected > 0 ? 'incomplete' : 'empty';
        }
        const code = s.section.code;
        if ((selectedIdsBySection.get(code) ?? []).length > 0) return 'done';
        const hasTeeth = (selection.teeth[code] ?? []).length > 0;
        const hasSectionMods = Object.values(selection.sectionModifiers[code] ?? {}).some((v) => v.length > 0);
        const hasTexts = (textsBySection.get(code) ?? []).some((o) => (texts[o.code] ?? '').trim());
        return hasTeeth || hasSectionMods || hasTexts ? 'incomplete' : 'empty';
    };

    const failMissing = React.useCallback((key: MissingField) => {
        setError(t(`validation.${key}`));
        setMissing(key);
        setErrorRevealTick((tick) => tick + 1);
    }, [t]);

    // Abierto con "Completar" desde el diálogo de confirmar: va derecho a lo primero que falta.
    const missingShownRef = React.useRef(false);
    React.useEffect(() => {
        if (!open || isLoading) {
            missingShownRef.current = false;
            return;
        }
        if (!showMissing || loadError || missingShownRef.current) return;
        missingShownRef.current = true;
        if (missingToConfirm.length === 0) return;
        setMarkAllMissing(true);
        failMissing(missingToConfirm[0]);
    }, [open, showMissing, isLoading, loadError, missingToConfirm, failMissing]);

    /** Confirmar: primero se marca lo que falta; la pregunta aparece cuando la orden está completa. */
    const requestSubmit = () => {
        if (missingToConfirm.length > 0) {
            setMarkAllMissing(true);
            failMissing(missingToConfirm[0]);
        } else setConfirmSubmit(true);
    };

    const reloadSedes = async () => {
        setIsReloadingSedes(true);
        setSedes(await fetchBookingSedes());
        setIsReloadingSedes(false);
    };

    const handleSave = React.useCallback(async (submitAfterSave: boolean, { acceptDoubtful = false, skipReading = false } = {}) => {
        if (savingRef.current) return;
        setError(null);
        setMissing(null);
        // Lo que falta puede estar por llegar de la lectura: primero se pregunta si esperarla.
        if (photoReading.isReading) {
            if (!skipReading) {
                setReadingPrompt(true);
                return;
            }
            cancelReading();
        }
        const missingKey = listMissing(submitAfterSave)[0];
        if (missingKey) return failMissing(missingKey);

        // Carga asistida: lo rojo (ilegible) no se guarda sin corregirlo o darlo por revisado; lo
        // amarillo (dudoso) se avisa y se puede guardar igual.
        if (fromPhoto) {
            const pendingRead = effectiveReviewItems.filter((i) => i.status === 'pending');
            const errors = pendingRead.filter((i) => i.level === 'error').length;
            if (errors > 0) {
                setError(t('photoRead.saveBlocked', { count: errors }));
                lastMarkRef.current = null;
                goToNextMark(true);
                return;
            }
            const warnings = pendingRead.filter((i) => i.level === 'warn').length;
            if (warnings > 0 && !acceptDoubtful) {
                setDoubtfulPrompt(warnings);
                return;
            }
        }

        savingRef.current = true;
        setIsSaving(true);
        try {
            const saved = await upsertStudyOrder(buildPayload());
            if (isCreating) setCreatedId(saved.id);
            savedPartiallyRef.current = true;
            setBaseline(formContent);

            // Las imágenes van después de la orden (necesitan su id). Si una falla, la orden ya está
            // guardada: se avisa y guardar de nuevo reintenta solo lo que falta.
            for (const side of STUDY_ORDER_IMAGE_SIDES) {
                const change = pendingImages[side];
                if (!change) continue;
                try {
                    setImages(change === 'remove'
                        ? await deleteStudyOrderImage(saved.id, side)
                        : await uploadStudyOrderImage(saved.id, side, change));
                    changeImage(side, undefined);
                } catch (err) {
                    const detail = err instanceof Error ? err.message : '';
                    setError([t('images.saveFailed', { side: t(`images.${side}`) }), detail].filter(Boolean).join(' '));
                    setErrorRevealTick((tick) => tick + 1);
                    return;
                }
            }

            if (submitAfterSave) {
                // Guardar primero y enviar después: el envío nunca se hace sobre
                // una versión vieja de lo que el doctor tiene en pantalla.
                const submitted = await submitStudyOrder(saved.id, { withoutDoctor: isClinicOrder && withoutDoctor });
                const moved = Number(submitted.moved_appointments ?? 0);
                const extra = [
                    submitted.resolved_handoff ? t('toast.handoffResolved') : '',
                    submitted.replaced_order_number
                        ? t('toast.orderReplaced', { number: submitted.replaced_order_number, count: moved })
                        : '',
                ].filter(Boolean).join(' ');
                toast({
                    title: t('toast.submittedTitle'),
                    description: [t('toast.submittedDescription', { number: submitted.order_number }), extra].filter(Boolean).join(' '),
                });
            } else {
                toast({
                    title: t(isCreating ? 'toast.draftCreatedTitle' : 'toast.savedTitle'),
                    description: isCreating ? t('toast.draftCreatedDescription') : undefined,
                });
            }
            onSaved?.(isCreating ? { id: saved.id, patientName: patientName.trim() } : undefined);
            savedPartiallyRef.current = false;
            onOpenChange(false);
        } catch (err) {
            setError(err instanceof Error ? err.message : t('toast.genericError'));
            setErrorRevealTick((tick) => tick + 1);
        } finally {
            savingRef.current = false;
            setIsSaving(false);
        }
    }, [listMissing, failMissing, buildPayload, formContent, toast, t, onSaved, onOpenChange,
        isCreating, isClinicOrder, patientName, withoutDoctor, pendingImages, changeImage,
        fromPhoto, effectiveReviewItems, goToNextMark, photoReading.isReading, cancelReading]);

    /** Si la orden quedó creada sin todas sus imágenes, se abre igual. */
    const closeWizard = () => {
        if (createdId) onSaved?.({ id: createdId, patientName: patientName.trim() });
        else if (orderId && savedPartiallyRef.current) onSaved?.();
        onOpenChange(false);
    };
    /** Mientras guarda no se cierra; con cambios sin guardar, primero se pregunta. */
    const handleOpenChange = (next: boolean) => {
        if (next) return onOpenChange(true);
        if (savingRef.current || patientFormRef.current.saving || doctorFormRef.current.saving) return;
        if (hasUnsavedChanges()) setDiscardPrompt('order');
        else closeWizard();
    };

    /** Lleva hasta un estudio elegido: ahí están sus opciones y su indicación. */
    const revealService = (service: StudyOrderCatalogService) => {
        // Después del render: al elegirlo, la tarjeta crece con sus opciones.
        window.requestAnimationFrame(() => {
            const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            spyLockRef.current.locked = false;
            scrollRef.current?.querySelector(`#${CSS.escape(`svc-${service.id}`)}`)
                ?.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
        });
    };
    const catalogSections = options?.sections ?? [];
    /** Hay formulario a la vista: sin él no se ofrece guardar ni avanzar. */
    const hasForm = !isLoading && !loadError && steps.length > 2;

    /**
     * Lo leído que no corresponde a ningún campo del formulario (fecha de la orden, un texto
     * ilegible...), en su paso: cada uno con su marca, igual que los campos.
     */
    const renderStepReview = (stepKey: string) => {
        if (!orderId && !fromPhoto) return null;
        const stepItems = reviewTargets.unplaced.get(stepKey) ?? [];
        if (stepItems.length === 0) return null;
        return (
            <div className="space-y-1.5 rounded-lg border border-dashed p-3">
                <p className="text-xs font-medium text-muted-foreground">{t('review.unplacedTitle')}</p>
                <ul className="space-y-1">
                    {stepItems.map((item) => (
                        <li key={item.id} className="flex items-start gap-2 text-sm">
                            <ReviewFlag items={[item]} className="mt-0.5" />
                            {/* `label` y `value_read` vienen de la lectura: van tal cual. */}
                            <span className="min-w-0 flex-1 break-words">
                                {item.label}
                                {item.value_read && (
                                    <span className="text-muted-foreground"> · <span className="font-mono">{item.value_read}</span></span>
                                )}
                            </span>
                        </li>
                    ))}
                </ul>
            </div>
        );
    };

    /**
     * Con los originales abiertos en una tablet no entran el riel, el formulario y los originales
     * lado a lado: el riel pasa a ser cajón (como en el celular) hasta lg.
     */
    const railIsDrawerUpToLg = !!panelOriginals && showOriginals;

    /**
     * Abre el alta de paciente. Lo que se buscó manda sobre el nombre; si todavía no hay paciente
     * elegido, el nombre, la cédula y el contacto de la orden (lo leído o lo escrito) van cargados.
     * Con un paciente elegido esos datos son de su ficha y no se copian a otra.
     */
    const openCreatePatient = (typed: string, spoken?: { document: string; phone: string }) => {
        if (savingRef.current) return;
        const fromOrder = !patientId;
        setSearchingPatient(false);
        setCreatePatient({
            open: true,
            name: typed || (fromOrder ? patientName.trim() : ''),
            document: spoken?.document || (fromOrder ? patientDocument.trim() : ''),
            phone: spoken?.phone || (fromOrder ? patientPhone.trim() : ''),
            email: fromOrder ? patientEmail.trim() : '',
        });
    };
    const openCreateDoctor = (typed: string) => {
        if (savingRef.current) return;
        setSearchingDoctor(false);
        setCreateDoctor({ open: true, name: typed || (!doctorId ? doctorOnOrder.trim() : '') });
    };

    const closePatientForm = () => { setCreatePatient((prev) => ({ ...prev, open: false })); clearQuiet(); };
    const closeDoctorForm = () => { setCreateDoctor((prev) => ({ ...prev, open: false })); clearQuiet(); };
    const cancelPatientForm = () => { if (patientFormRef.current.dirty) setDiscardPrompt('patient'); else closePatientForm(); };
    const cancelDoctorForm = () => { if (doctorFormRef.current.dirty) setDiscardPrompt('doctor'); else closeDoctorForm(); };

    // ── Dictado ──────────────────────────────────────────────────────────────
    /** De momento solo para quien carga órdenes de otros (recepción), no para el doctor con la suya. */
    const canDictate = canChooseDoctor && hasForm;
    /** La orden del portal conserva su canal. */
    const canDictateChannel = isClinicOrder && channel !== 'portal';
    const dictationCatalog = React.useMemo(() => (options
        ? { options, sedes, channels: canDictateChannel ? [...STUDY_ORDER_CHANNELS] : [] }
        : null), [options, sedes, canDictateChannel]);
    const dictationState = React.useMemo<DictationFormState>(
        () => ({ values: readableValues, sedeId, channel, clinicalNotes, autoContact: autoFilled }),
        [readableValues, sedeId, channel, clinicalNotes, autoFilled],
    );
    /**
     * Revisión por voz: ir de un problema a otro, confirmarlo o descartarlo (el que se está mirando o
     * el que nombró el agente), verlo en el original e ir al resumen. Usa las mismas acciones que la
     * tarjeta sobre el original.
     */
    const focusedIssueId = originalFocus && !originalFocus.quiet ? originalFocus.itemId : null;
    const onReviewCommand = (command: StudyOrderReviewCommand) => {
        const ordered = sortIssues(issueItems);
        const at = ordered.findIndex((i) => i.id === focusedIssueId);
        const target = command.issueId
            ? effectiveReviewItems.find((i) => i.id === command.issueId) ?? null
            : focusedIssueId ? effectiveReviewItems.find((i) => i.id === focusedIssueId) ?? null : null;
        switch (command.action) {
            case 'summary':
                goTo(steps.length - 1);
                return;
            case 'next':
            case 'previous': {
                if (ordered.length === 0) { goTo(steps.length - 1); return; }
                const step = command.action === 'next' ? 1 : -1;
                const index = at < 0 ? (step > 0 ? 0 : ordered.length - 1) : (at + step + ordered.length) % ordered.length;
                selectIssue(ordered[index]);
                return;
            }
            case 'locate':
                if (target) selectIssue(target);
                return;
            case 'confirm':
            case 'discard': {
                const actions = fromPhoto ? localReviewActions : orderId ? reviewActions : null;
                if (!target || !actions || target.status !== 'pending') return;
                void actions.mark(target, command.action === 'confirm' ? 'confirmed' : 'dismissed').then((done) => {
                    if (done) focusNextPending(target);
                });
            }
        }
    };

    const dictation = useStudyOrderDictation({
        enabled: open && canDictate && !isSaving,
        review: {
            issues: issueItems.map((i) => ({ id: i.id, label: i.label })),
            focusedIssueId,
            onCommand: onReviewCommand,
        },
        onSaveDraft: () => { void handleSave(false); },
        catalog: dictationCatalog,
        state: dictationState,
        canPickDoctor: isClinicOrder,
        canRegister: { patient: canCreatePatient, doctor: canCreateDoctor },
        // Registrar sigue siendo a mano: se abre el alta con lo dicho.
        onRegister: (role, { name, document, phone }) => {
            if (role === 'doctor') { openCreateDoctor(name); return; }
            openCreatePatient(name, { document, phone });
        },
        onChange: (next) => {
            const { patient, doctor } = next.values;
            if (patient.id !== patientId || patient.name !== patientName) {
                setSearchingPatient(false);
                setEditContact(false);
                if (createPatient.open) closePatientForm();
            }
            setPatientId(patient.id);
            setPatientName(patient.name);
            setPatientDocument(patient.document);
            setPatientPhone(patient.phone);
            setPatientEmail(patient.email);
            setAutoFilled(next.autoContact);
            if (doctor.id !== doctorId || doctor.without !== withoutDoctor) {
                setSearchingDoctor(false);
                if (createDoctor.open) closeDoctorForm();
            }
            setDoctorId(doctor.id);
            setDoctorName(doctor.name);
            setWithoutDoctor(doctor.without);
            setSelection(next.values.selection);
            setTexts(next.values.texts);
            setDeliveryMethods(next.values.deliveryMethods);
            setSedeId(next.sedeId);
            setChannel(next.channel);
            setClinicalNotes(next.clinicalNotes);
        },
        onReveal: (targetId) => {
            // Después del render: las opciones aparecen al elegir su estudio.
            window.requestAnimationFrame(() => {
                const field = document.getElementById(targetId);
                if (!field || !scrollRef.current?.contains(field)) return;
                const target = field.closest<HTMLElement>('[data-voice-target]') ?? field;
                const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                spyLockRef.current.locked = false;
                target.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
                target.animate(
                    [{ boxShadow: '0 0 0 3px hsl(var(--primary))' }, { boxShadow: '0 0 0 3px hsl(var(--primary))', offset: 0.6 }, { boxShadow: '0 0 0 3px transparent' }],
                    { duration: 1800 },
                );
            });
        },
    });
    const resetDictation = dictation.reset;
    React.useEffect(() => resetDictation(), [open, orderId, resetDictation]);

    /** El foco entra en el primer campo del alta (en pantallas táctiles no: taparía todo el teclado). */
    const focusFirstField = (box: HTMLElement | null) => {
        if (window.matchMedia('(pointer: coarse)').matches) return;
        box?.querySelector<HTMLInputElement>('input:not([disabled])')?.focus();
    };
    const patientFormOpen = createPatient.open;
    const doctorFormOpen = createDoctor.open;
    React.useEffect(() => {
        if (!patientFormOpen) return;
        const frame = window.requestAnimationFrame(() => focusFirstField(patientFormBoxRef.current));
        return () => window.cancelAnimationFrame(frame);
    }, [patientFormOpen]);
    React.useEffect(() => {
        if (!doctorFormOpen) return;
        const frame = window.requestAnimationFrame(() => focusFirstField(doctorFormBoxRef.current));
        return () => window.cancelAnimationFrame(frame);
    }, [doctorFormOpen]);

    /** Al entrar en un campo del alta, la foto va al lugar donde se leyó ese dato. */
    const followField = (fields: Record<string, ReviewPatientField>) => (event: React.FocusEvent<HTMLElement>) => {
        if (!panelOriginals || !showOriginals) return;
        const field = fields[(event.target as HTMLInputElement).name ?? ''];
        const item = field && reviewTargets.patientFields.get(field)
            ?.find((i) => hasSource(i) && !!i.source?.attachment_id);
        if (item) locateQuietly(item);
    };

    /** El paciente recién registrado: lo que se revisó en el alta manda sobre lo leído de la orden. */
    const handlePatientRegistered = (user: User) => {
        closePatientForm();
        setEditContact(false);
        // Sin id no se lo puede elegir: el alta ya avisó que hay que buscarlo en la lista.
        if (!user.id) { setSearchingPatient(true); return; }
        setPatientId(user.id);
        setPatientName(user.name);
        if (user.identity_document) setPatientDocument(user.identity_document);
        if (user.phone_number) setPatientPhone(user.phone_number);
        if (user.email) setPatientEmail(user.email);
        setAutoFilled({ document: !!user.identity_document, phone: !!user.phone_number, email: !!user.email });
        // Registrarlo es haber revisado sus datos: las marcas de la lectura quedan resueltas.
        if (fromPhoto) {
            setReviewItems((prev) => prev.map((item) => (
                item.status === 'pending' && ['patient.name', 'patient.document', 'patient.phone'].includes(item.field)
                    ? { ...item, status: 'confirmed' as const }
                    : item
            )));
        }
    };

    /** Elegir el paciente: desde el formulario o desde la tarjeta sobre el original. */
    const handlePatientChange = (id: string, user?: User) => {
        setPatientId(id);
        setSearchingPatient(false);
        setEditContact(false);
        if (!user) return;
        setPatientName(user.name);

        // Cada campo se resuelve igual: si lo había puesto el paciente anterior, se reemplaza por
        // el del nuevo —vacío incluido, para no arrastrar un dato ajeno—; si lo escribió el
        // derivador, se respeta.
        //
        // Se decide todo primero y recién después se aplica: poner los setters dentro del updater
        // de `setAutoFilled` los ejecutaría dos veces en modo estricto.
        const resolve = (wasAuto: boolean, current: string, incoming: string) =>
            (!wasAuto && current.trim())
                ? { value: current, auto: false }
                : { value: incoming, auto: !!incoming };

        const doc = resolve(autoFilled.document, patientDocument, user.identity_document || '');
        const tel = resolve(autoFilled.phone, patientPhone, user.phone_number || '');
        const mail = resolve(autoFilled.email, patientEmail, user.email || '');

        setPatientDocument(doc.value);
        setPatientPhone(tel.value);
        setPatientEmail(mail.value);
        setAutoFilled({ document: doc.auto, phone: tel.auto, email: mail.auto });
    };

    /**
     * El campo del punto que se está mirando en el original, para corregirlo desde la tarjeta
     * (sobre todo en el celular, donde el formulario queda tapado). Usa el mismo estado y los
     * mismos handlers que el formulario. Null si el punto no corresponde a un campo.
     */
    const editorPropsFor = (item: StudyOrderReviewItem, markEdited: () => void): ReviewFieldEditorProps | null => {
        const { target } = resolveReviewTarget(item, options);
        if (!target) return null;
        const edited = <A extends unknown[]>(fn: (...args: A) => void) => (...args: A) => { fn(...args); markEdited(); };

        switch (target.kind) {
            case 'patient':
                switch (target.field) {
                    case 'document':
                        return {
                            kind: 'text', label: t('form.patientDocument'), value: patientDocument,
                            onChange: edited((v: string) => { setPatientDocument(v); markManual('document'); }),
                        };
                    case 'phone':
                        return {
                            kind: 'text', label: t('form.patientPhone'), value: patientPhone,
                            onChange: edited((v: string) => { setPatientPhone(v); markManual('phone'); }),
                        };
                    case 'doctor':
                        // Carga asistida: el doctor se elige de la lista (incluye derivantes), nunca como texto.
                        if (fromPhoto) {
                            return {
                                kind: 'custom',
                                label: t('form.referringDoctor'),
                                children: (
                                    <DoctorSelector
                                        value={doctorId}
                                        selectedDoctorName={doctorName}
                                        placeholder={t('form.doctorSearch')}
                                        triggerText={t('form.doctorPick')}
                                        className="h-8 w-full text-sm"
                                        includeReferrers
                                        onValueChange={edited((id: string, doctor?: { name?: string }) => {
                                            setWithoutDoctor(false);
                                            setDoctorId(id);
                                            setDoctorName(doctor?.name ?? '');
                                            setSearchingDoctor(false);
                                        })}
                                        onRequestCreate={canCreateDoctor ? openCreateDoctor : undefined}
                                    />
                                ),
                            };
                        }
                        return { kind: 'text', label: t('form.referringDoctorName'), value: referringDoctorName, onChange: edited(setReferringDoctorName) };
                    case 'delivery':
                        return {
                            kind: 'toggles',
                            label: t('form.deliverySection'),
                            options: (options?.delivery ?? []).map((o) => ({ code: o.code, label: o.label, checked: deliveryMethods.includes(o.code) })),
                            onToggle: edited((code: string) => setDeliveryMethods((prev) => prev.includes(code)
                                ? prev.filter((c) => c !== code)
                                : [...prev, code])),
                        };
                    case 'name':
                        return {
                            kind: 'custom',
                            label: t('form.patientName'),
                            children: (
                                <UserSelector
                                    filterType="PACIENTE"
                                    value={patientId}
                                    selectedUserName={patientName}
                                    showIdentityDocument
                                    placeholder={t('filterPlaceholder')}
                                    triggerText={t('form.patientName')}
                                    className="h-8 w-full text-sm"
                                    onValueChange={edited(handlePatientChange)}
                                />
                            ),
                        };
                }
                return null;
            case 'text': {
                const option = target.option;
                return {
                    kind: 'text',
                    label: option?.label ?? item.label,
                    value: texts[target.code] ?? '',
                    multiline: option?.input_type === 'textarea',
                    type: option?.input_type === 'date' ? 'date' : 'text',
                    onChange: edited((v: string) => handleTextChange(target.code, v)),
                };
            }
            case 'service': {
                const { service } = target;
                return {
                    kind: 'service',
                    name: service.name,
                    checked: selection.services.has(service.id),
                    onToggle: edited(() => handleToggleService(service)),
                    note: selection.itemNotes[service.id] ?? '',
                    onNoteChange: edited((note: string) => handleItemNoteChange(service.id, note)),
                };
            }
            case 'option': {
                // Se muestra el grupo entero: la duda suele ser cuál de las opciones estaba marcada.
                const option = target.option;
                if (!option) return null;
                const groupCode = option.group_code ?? '';
                const group = (options?.modifiers ?? []).filter((o) => (o.group_code ?? '') === groupCode
                    && (option.service_id ? o.service_id === option.service_id : !o.service_id && o.section_code === target.section));
                const checkedCodes = option.service_id
                    ? selection.itemModifiers[option.service_id]?.[groupCode] ?? []
                    : selection.sectionModifiers[target.section]?.[groupCode] ?? [];
                return {
                    kind: 'toggles',
                    label: option.label,
                    options: group.map((o) => ({ code: o.code, label: o.label, checked: checkedCodes.includes(o.code) })),
                    onToggle: edited((code: string) => option.service_id
                        ? handleToggleItemModifier(option.service_id, groupCode, code)
                        : handleToggleSectionModifier(target.section, groupCode, code)),
                };
            }
            case 'teeth':
                return {
                    kind: 'teeth',
                    label: regionGroupBySection.get(target.section)?.label ?? item.label,
                    value: selection.teeth[target.section] ?? [],
                    onChange: edited((teeth: string[]) => handleTeethChange(target.section, teeth)),
                };
        }
    };
    const renderFocusEditor = (item: StudyOrderReviewItem, markEdited: () => void) => {
        // Con el alta abierta, sus datos se corrigen ahí y no en los de la orden.
        const { target } = resolveReviewTarget(item, options);
        if (target?.kind === 'patient' && target.field !== 'delivery' && (createPatient.open || createDoctor.open)) return null;
        const props = editorPropsFor(item, markEdited);
        return props ? <ReviewFieldEditor {...props} /> : null;
    };

    // ── Tarjetas de paciente y doctor ────────────────────────────────────────
    const patientFlags = (field: ReviewPatientField) => reviewTargets.patientFields.get(field);
    const contactNeedsReview = !!reviewLevelOf(patientFlags('document')) || !!reviewLevelOf(patientFlags('phone'));
    // Lo dudoso de un paciente ya elegido se corrige en la orden: sus campos se abren y quedan
    // abiertos (si se cerraran al corregir, desaparecerían mientras se escribe).
    React.useEffect(() => {
        if (!patientId || !contactNeedsReview || contactAutoOpenedRef.current === patientId) return;
        // Una sola vez por paciente: si se cierra, no se vuelve a abrir solo.
        contactAutoOpenedRef.current = patientId;
        setEditContact(true);
    }, [patientId, contactNeedsReview]);
    /** Los datos como estaban al empezar a editarlos, para poder cancelar. */
    const contactBeforeRef = React.useRef({ document: '', phone: '', email: '', auto: autoFilled });
    React.useEffect(() => {
        if (editContact) contactBeforeRef.current = { document: patientDocument, phone: patientPhone, email: patientEmail, auto: autoFilled };
        // Solo al abrir: lo que se escribe después no cambia el punto de partida.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editContact, patientId]);
    const cancelEditContact = () => {
        const before = contactBeforeRef.current;
        setPatientDocument(before.document);
        setPatientPhone(before.phone);
        setPatientEmail(before.email);
        setAutoFilled(before.auto);
        setEditContact(false);
    };
    const hasPatientData = !!(patientName.trim() || patientDocument.trim() || patientPhone.trim());
    const patientInvalid = isMissing('patientRequired', 'patientNameRequired');
    const showPatientCard = createPatient.open || (!searchingPatient && hasPatientData);
    // Sin paciente de la clínica, los datos se escriben directamente en la orden.
    const showContact = !createPatient.open && (editContact || (!patientId && (!isClinicOrder || !canCreatePatient)));
    const contactFields = (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-4">
            <div className="space-y-1.5">
                <Label htmlFor="so-doc" className="flex items-center gap-1.5">
                    {t('form.patientDocument')}
                    <ReviewFlag items={reviewTargets.patientFields.get('document')} />
                </Label>
                <Input id="so-doc" className={cn('h-10', reviewFieldClass(reviewTargets.patientFields.get('document')))} value={patientDocument} onChange={(e) => { setPatientDocument(e.target.value); markManual('document'); }} />
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="so-phone" className="flex items-center gap-1.5">
                    {t('form.patientPhone')}
                    <ReviewFlag items={reviewTargets.patientFields.get('phone')} />
                </Label>
                <Input id="so-phone" className={cn('h-10', reviewFieldClass(reviewTargets.patientFields.get('phone')))} value={patientPhone} onChange={(e) => { setPatientPhone(e.target.value); markManual('phone'); }} />
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="so-email" className="flex items-center gap-1.5">{t('form.patientEmail')}</Label>
                <Input id="so-email" className="h-10" type="email" value={patientEmail} onChange={(e) => { setPatientEmail(e.target.value); markManual('email'); }} />
            </div>
        </div>
    );
    /** Mientras se registra a alguien, paciente y doctor ocupan la fila entera: el alta necesita el ancho. */
    const personRowClass = createPatient.open || createDoctor.open ? FULL_ROW : PERSON_ROW;
    const patientMeta = (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {([
                ['document', t('form.patientDocument'), patientDocument],
                ['phone', t('form.patientPhone'), patientPhone],
            ] as const).filter(([field, , value]) => value.trim() || patientFlags(field)?.length).map(([field, label, value]) => (
                <span key={field} className="inline-flex items-center gap-1" title={label}>
                    {value.trim() && <span className="sr-only">{label}: </span>}
                    <span className="tabular-nums">{value.trim() || `${label}: —`}</span>
                    <ReviewFlag items={patientFlags(field)} />
                </span>
            ))}
            {patientEmail.trim() && <span className="min-w-0 break-all">{patientEmail.trim()}</span>}
        </span>
    );
    const unregisteredBadge = (
        <Badge variant="outline" className="border-amber-500/50 px-1.5 py-0 text-[11px] font-normal text-amber-700 dark:text-amber-400">
            {t('person.unregistered')}
        </Badge>
    );

    const title = orderId
        ? t('form.editTitle', { number: orderNumber || loadedNumber })
        : t('form.title');

    return (
        <ReviewLocateProvider value={originals || fromPhoto ? locateOriginal : null}>
        <ReviewActionsProvider value={fromPhoto ? localReviewActions : orderId ? reviewActions : null}>
        <ResizableSheet
            open={open}
            onOpenChange={handleOpenChange}
            defaultWidth={980}
            minWidth={560}
            maxWidth={1400}
            storageKey="study-order-wizard-width"
            defaultFullscreen
            // Escape no cierra la orden: se perdería todo lo cargado. Se cierra con la X o Cancelar.
            disableEscapeClose
            hideFullscreenToggle={!!panelOriginals && showOriginals}
        >
            {/* Originales a todo lo alto de la hoja, a la derecha de cabecera, formulario y pie (ancho
                ajustable); donde no entran las dos columnas los tapan (se cierran con su botón). */}
                <OriginalsSplit
                    label={panelShowsPhotos ? t('photoRead.photos') : t('wizard.originals')}
                    storageKey="study-order-wizard-originals"
                    onMaximizedChange={setOriginalsMaximized}
                    originals={panelOriginals && showOriginals ? (maximizeButton) => (
                        <OrderFilesPanel
                            files={originalFiles}
                            loadFile={loadOriginal}
                            focus={originalFocus}
                            focusItem={focusItem}
                            onClearFocus={clearOriginalFocus}
                            onFocusResolved={focusNextPending}
                            focusNavigation={focusNavigation}
                            renderFocusEditor={renderFocusEditor}
                            selectRequest={viewerSelect}
                            // La X de la hoja queda arriba a la derecha, sobre el visor (su botón de pantalla
                            // completa se oculta mientras el visor está abierto: ya tiene el suyo).
                            headerClassName="min-h-[3.75rem] pr-14"
                            headerActions={(
                                <>
                                    {maximizeButton}
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon"
                                        className="h-7 w-7 shrink-0"
                                        onClick={() => setShowOriginals(false)}
                                        aria-label={panelShowsPhotos ? t('photoRead.hidePhotos') : t('wizard.hideOriginals')}
                                        title={panelShowsPhotos ? t('photoRead.hidePhotos') : t('wizard.hideOriginals')}
                                    >
                                        <PanelRightClose className="h-3.5 w-3.5" aria-hidden="true" />
                                    </Button>
                                </>
                            )}
                            className="h-full"
                        />
                    ) : null}
                >
            <div className="flex h-full flex-col overflow-hidden bg-card">
                {/* Cabecera */}
                {/* A la derecha quedan la X de la hoja y, desde md, el botón de pantalla completa. */}
                <div className="flex-none border-b px-4 py-3 sm:px-5">
                {/* Margen y no relleno: por el z-index (los resultados del buscador van sobre el cuerpo) los taparía. */}
                <div className="relative z-40 mr-10 [container-type:inline-size] md:mr-24">
                <div className="flex min-h-10 flex-wrap items-center gap-3">
                    <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary sm:grid">
                        <ClipboardList className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <SheetTitle className="truncate text-base font-semibold text-foreground">
                            {title}
                        </SheetTitle>
                        <SheetDescription className="truncate text-sm text-muted-foreground">
                            {totalSelected > 0
                                ? t('form.selectedCount', { count: totalSelected })
                                : !isClinicOrder ? t('form.noServicesSelected')
                                    : canReadPhotos ? t('images.formHintRead') : isCreating ? t('images.formHint') : t('form.noServicesYet')}
                        </SheetDescription>
                    </div>
                    {hasForm && (
                        <>
                            {/* Donde no entra junto al título, se despliega debajo. */}
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="shrink-0 [@container_(min-width:40rem)]:hidden"
                                aria-expanded={isSearchOpen}
                                aria-label={t('studySearch.label')}
                                title={t('studySearch.label')}
                                onClick={() => setIsSearchOpen((v) => !v)}
                            >
                                <Search className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <StudyOrderStudySearch
                                className={cn(
                                    'order-last basis-full',
                                    '[@container_(min-width:40rem)]:order-none [@container_(min-width:40rem)]:block [@container_(min-width:40rem)]:basis-1/2',
                                    !isSearchOpen && 'hidden',
                                )}
                                autoFocus={isSearchOpen}
                                sections={catalogSections}
                                selectedIds={selection.services}
                                onAdd={handleToggleService}
                                onReveal={(service) => { setIsSearchOpen(false); revealService(service); }}
                                disabled={isSaving}
                            />
                        </>
                    )}
                    {/* Visor oculto: se vuelve a abrir desde acá (y no con una pestaña pegada a la X). */}
                    {panelOriginals && !showOriginals && (
                        <Button
                            type="button"
                            variant="outline"
                            className="shrink-0 px-3"
                            onClick={openOriginals}
                            title={panelShowsPhotos ? t('photoRead.showPhotos') : t('wizard.showOriginals')}
                            aria-label={panelShowsPhotos ? t('photoRead.showPhotos') : t('wizard.showOriginals')}
                            data-help-id="study-orders.btn.show-originals"
                        >
                            <Images className="h-4 w-4" aria-hidden="true" />
                            <span className="hidden sm:inline">{panelShowsPhotos ? t('photoRead.showPhotos') : t('wizard.showOriginals')}</span>
                        </Button>
                    )}
                    {canDictate && <StudyOrderDictationButton dictation={dictation} disabled={isSaving} />}
                    {orderId && chatterEnabled && (
                        <Button
                            type="button"
                            variant={showChatter ? 'secondary' : 'outline'}
                            size="sm"
                            className="shrink-0"
                            aria-pressed={showChatter}
                            onClick={() => toggleChatter(!showChatter)}
                            title={showChatter ? t('chatter.hide') : t('chatter.show')}
                        >
                            <MessagesSquare className="h-4 w-4 sm:mr-1.5" aria-hidden="true" />
                            <span className="hidden sm:inline">{t('chatter.title')}</span>
                        </Button>
                    )}
                </div>
                </div>
                </div>

                {canDictate && <StudyOrderDictationBar dictation={dictation} />}

                {/* Lectura en segundo plano: se puede seguir completando mientras tanto. */}
                {!isLoading && photoReading.status !== 'idle' && (
                    <div className="flex flex-none flex-wrap items-center gap-x-4 gap-y-1.5 border-b bg-muted/30 px-4 py-2 text-xs sm:px-5" aria-live="polite">
                        {photoReading.isReading ? (
                            <>
                                <span className="inline-flex items-center gap-1.5 font-medium">
                                    <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
                                    {t('photoRead.bar.reading')}
                                </span>
                                <span className="hidden text-muted-foreground sm:inline">{t('photoRead.bar.readingHint')}</span>
                                <Button type="button" size="sm" variant="ghost" className="ml-auto h-7 px-2.5 text-xs" onClick={cancelReading}>
                                    {t('photoRead.bar.cancel')}
                                </Button>
                            </>
                        ) : (
                            <>
                                <span className="inline-flex items-center gap-1.5 font-medium text-destructive">
                                    <CircleAlert className="h-4 w-4" aria-hidden="true" />
                                    {t('photoRead.bar.failed')}
                                </span>
                                <span className="min-w-0 break-words text-muted-foreground">
                                    {photoReading.timedOut ? t('photoRead.bar.timedOut') : photoReading.error}
                                </span>
                                <Button type="button" size="sm" variant="outline" className="ml-auto h-7 px-2.5 text-xs" onClick={photoReading.retry}>
                                    {t('photoRead.bar.retry')}
                                </Button>
                            </>
                        )}
                    </div>
                )}

                {/* Carga asistida: qué falta mirar, siempre a la vista. El detalle de cada dato está en
                    su marca, junto al campo; "Siguiente" lleva de una marca a la otra. */}
                {fromPhoto && !isLoading && photoReading.status === 'idle' && (
                    <div className="flex flex-none flex-wrap items-center gap-x-4 gap-y-1.5 border-b bg-muted/30 px-4 py-2 text-xs sm:px-5" aria-live="polite">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                            <ScanText className="h-4 w-4 text-primary" aria-hidden="true" />
                            {t('photoRead.bar.title')}
                        </span>
                        {pendingErrorCount > 0 && (
                            <span className="inline-flex items-center gap-1 font-medium text-destructive">
                                <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                                {t('photoRead.bar.errors', { count: pendingErrorCount })}
                            </span>
                        )}
                        {pendingWarnCount > 0 && (
                            <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                                <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                                {t('photoRead.bar.warnings', { count: pendingWarnCount })}
                            </span>
                        )}
                        {pendingMarks.length === 0 && (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                                <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                {t('photoRead.bar.allReviewed')}
                            </span>
                        )}
                        <span className="hidden text-muted-foreground lg:inline">{t('photoRead.bar.hint')}</span>
                        {pendingMarks.length > 0 && (
                            <Button type="button" size="sm" variant="outline" className="ml-auto h-7 px-2.5 text-xs" onClick={() => goToNextMark()}>
                                {t('photoRead.bar.next')}
                                <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                        )}
                    </div>
                )}

                {/* Cuerpo: riel de secciones a la izquierda, contenido a la derecha */}
                <div className="relative flex min-h-0 flex-1 overflow-hidden">
                    {hasForm && !originalsMaximized && (
                        <>
                        {/* Fondo que cierra el cajón al tocar fuera. Sólo en mobile. */}
                        {isRailOpen && (
                            <button
                                type="button"
                                aria-label={t('wizard.closeSteps')}
                                onClick={() => setIsRailOpen(false)}
                                className={cn(
                                    'absolute inset-0 z-20 bg-background/70 backdrop-blur-[1px]',
                                    railIsDrawerUpToLg ? 'lg:hidden' : 'sm:hidden',
                                )}
                            />
                        )}
                        {/* Botón flotante del cajón. Vive acá y no en el pie para
                            quedar sobre el contenido, al alcance del pulgar, y
                            desaparece mientras el cajón está abierto: ahí lo que
                            hace falta es cerrarlo tocando fuera. */}
                        {!isRailOpen && (
                            <Button
                                type="button"
                                size="icon"
                                onClick={() => setIsRailOpen(true)}
                                aria-label={t('wizard.steps')}
                                className={cn(
                                    'absolute bottom-4 left-4 z-20 h-12 w-12 rounded-full shadow-lg',
                                    railIsDrawerUpToLg ? 'lg:hidden' : 'sm:hidden',
                                )}
                            >
                                <PanelLeft className="h-5 w-5" />
                            </Button>
                        )}
                        <nav
                            ref={railRef}
                            aria-label={t('wizard.steps')}
                            className={cn(
                                'w-64 flex-none overflow-y-auto border-r p-2',
                                // Violeta claro: separa el riel del contenido sin
                                // competir con los colores de estado de cada paso
                                // (verde/rojo/gris). En oscuro se baja mucho la
                                // luminosidad para que siga siendo un fondo.
                                'bg-violet-50 dark:bg-violet-950/30',
                                // Mobile: cajón que entra desde la izquierda por encima
                                // del contenido. Escritorio: columna fija de siempre.
                                'absolute inset-y-0 left-0 z-30 shadow-xl transition-transform duration-200',
                                railIsDrawerUpToLg
                                    ? 'lg:static lg:z-auto lg:translate-x-0 lg:shadow-none'
                                    : 'sm:static sm:z-auto sm:translate-x-0 sm:shadow-none',
                                isRailOpen ? 'translate-x-0' : '-translate-x-full',
                            )}
                        >
                            {steps.map((s, index) => {
                                const label = stepLabel(s);
                                const count = s.kind === 'section'
                                    ? (selectedIdsBySection.get(s.section.code) ?? []).length
                                    : 0;
                                const stepReviewItems = s.kind === 'review'
                                    ? pendingReviewItems
                                    : reviewTargets.byStep.get(s.kind === 'patient' ? PATIENT_STEP : s.section.code) ?? [];
                                const reviewCount = stepReviewItems.length;
                                const reviewIsError = reviewLevelOf(stepReviewItems) === 'error';
                                const state = stepState(s);
                                const missingCount = s.kind === 'patient' ? missingInPatientStep
                                    : s.kind === 'review' ? missingToConfirm.length : 0;
                                const isCurrent = index === activeIndex;
                                return (
                                    <button
                                        key={label}
                                        ref={(node) => { railItemRefs.current[index] = node; }}
                                        type="button"
                                        onClick={() => goTo(index)}
                                        aria-current={isCurrent ? 'location' : undefined}
                                        className={cn(
                                            'group flex w-full items-start gap-2.5 rounded-md px-2.5 py-2.5 text-left transition-colors',
                                            // Más marcado que antes: sobre el riel violeta,
                                            // un 10% del primary —que en este tema TAMBIÉN es
                                            // violeta— quedaba casi invisible.
                                            isCurrent
                                                ? 'bg-primary/20 ring-1 ring-primary/40'
                                                : 'hover:bg-primary/10',
                                        )}
                                    >
                                        {/* Punto de estado: verde hecho, ámbar le falta algo, rojo incompleto, gris sin tocar */}
                                        <span
                                            className={cn(
                                                'mt-1.5 h-2.5 w-2.5 flex-none rounded-full',
                                                state === 'done' && 'bg-emerald-500',
                                                state === 'pending' && 'bg-amber-500',
                                                state === 'incomplete' && 'bg-destructive',
                                                state === 'empty' && 'bg-muted-foreground/30',
                                            )}
                                            aria-hidden="true"
                                        />
                                        <span
                                            className={cn(
                                                // Dos líneas: entra el nombre completo sin recortar.
                                                'line-clamp-2 flex-1 text-sm leading-snug',
                                                isCurrent && 'font-semibold',
                                                state === 'done' && 'text-emerald-600 dark:text-emerald-400',
                                                state === 'pending' && 'text-foreground',
                                                state === 'incomplete' && 'text-destructive',
                                                state === 'empty' && 'text-muted-foreground',
                                            )}
                                        >
                                            {label}
                                        </span>
                                        {reviewCount > 0 && (
                                            <span
                                                className={cn(
                                                    'mt-0.5 flex h-4 flex-none items-center gap-0.5 rounded-full px-1 text-[10px] font-medium tabular-nums',
                                                    reviewIsError
                                                        ? 'bg-destructive/15 text-destructive'
                                                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
                                                )}
                                                title={t('review.pendingCount', { count: reviewCount })}
                                            >
                                                <ListChecks className="h-3 w-3" aria-hidden="true" />
                                                {reviewCount}
                                                <span className="sr-only">{t('review.pendingCount', { count: reviewCount })}</span>
                                            </span>
                                        )}
                                        {missingCount > 0 && (
                                            <span
                                                className={cn(
                                                    'mt-0.5 flex-none whitespace-nowrap rounded-full border px-1.5 text-[10px] font-medium leading-4 tabular-nums',
                                                    markAllMissing
                                                        ? 'border-destructive/40 bg-destructive/10 text-destructive'
                                                        : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400',
                                                )}
                                                title={t('wizard.missing.countLong', { count: missingCount })}
                                            >
                                                <span aria-hidden="true">{t('wizard.missing.count', { count: missingCount })}</span>
                                                <span className="sr-only">{t('wizard.missing.countLong', { count: missingCount })}</span>
                                            </span>
                                        )}
                                        {count > 0 && (
                                            <span className="mt-0.5 grid h-4 min-w-4 flex-none place-items-center rounded-full bg-emerald-500/15 px-1 text-[10px] font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                                                {count}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                            <StudyOrderIssueList
                                variant="rail"
                                items={issueItems}
                                groupOf={issueGroupOf}
                                onSelect={selectIssue}
                                activeId={originalFocus && !originalFocus.quiet ? originalFocus.itemId : null}
                            />
                        </nav>
                        </>
                    )}

                {/* Abajo deja lugar para el botón flotante del riel mientras se muestra. */}
                <div
                    ref={setScrollContainer}
                    className={cn(
                        'min-h-0 flex-1 overflow-y-auto px-4 sm:px-5',
                        !hasForm && 'pt-4 sm:pt-5',
                        hasForm
                            ? (railIsDrawerUpToLg ? 'pb-20 lg:pb-5' : 'pb-20 sm:pb-5')
                            : 'pb-4 sm:pb-5',
                    )}
                >
                    {isLoading ? (
                        <div className="space-y-3">
                            <Skeleton className="h-10 w-full" />
                            <Skeleton className="h-24 w-full" />
                            <Skeleton className="h-40 w-full" />
                        </div>
                    ) : loadError ? (
                        <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center" role="alert">
                            <CircleAlert className="h-8 w-8 text-destructive" aria-hidden="true" />
                            <div className="space-y-1">
                                <p className="font-medium">{t(orderId ? 'wizard.loadErrorEdit' : 'wizard.loadError')}</p>
                                <p className="break-words text-sm text-muted-foreground">{loadError}</p>
                            </div>
                            <Button type="button" variant="outline" onClick={() => setLoadAttempt((n) => n + 1)}>{t('board.retry')}</Button>
                        </div>
                    ) : steps.length <= 2 ? (
                        // Sin secciones no hay nada que pedir: pasa cuando el catálogo
                        // de la clínica todavía no está cargado.
                        <div className="mx-auto max-w-md py-16 text-center">
                            <p className="text-sm text-muted-foreground">{t('wizard.noCatalog')}</p>
                        </div>
                    ) : (
                        <div className="pb-2 [container-type:inline-size]">
                            {steps.map((step, index) => {
                                const count = step.kind === 'section'
                                    ? (selectedIdsBySection.get(step.section.code) ?? []).length
                                    : 0;
                                return (
                                    <section
                                        key={step.kind === 'section' ? step.section.code : step.kind}
                                        ref={(node) => { sectionRefs.current[index] = node; }}
                                        aria-labelledby={`so-step-${index}`}
                                        className={cn(index > 0 && 'mt-8')}
                                    >
                                        {/* Título de la sección: queda arriba mientras se recorre y lo reemplaza el de la siguiente. */}
                                        <div className="sticky top-0 z-10 -mx-4 mb-4 flex items-center gap-2 border-b bg-card px-4 py-3 sm:-mx-5 sm:px-5">
                                            <h3 id={`so-step-${index}`} className="text-sm font-semibold">{stepLabel(step)}</h3>
                                            {count > 0 && (
                                                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-emerald-500/15 px-1.5 text-[11px] font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                                                    {count}
                                                </span>
                                            )}
                                        </div>
                                        {index === 1 && step.kind === 'section' && isMissing('itemsRequired') && (
                                            <div tabIndex={-1} data-missing-field="itemsRequired" className="mb-4 rounded-lg border border-destructive/40 bg-destructive/5 p-3 outline-none">
                                                {renderMissing('itemsRequired')}
                                            </div>
                                        )}
                                        {step.kind === 'patient' ? (
                                        <div className="space-y-6">
                                            {sourceIntakeId && (
                                                <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
                                                    <p>{t('wizard.fromHandoff')}</p>
                                                    {replacesOrderNumber && (
                                                        <p className="font-medium">
                                                            {t('wizard.replacesOrder', { number: replacesOrderNumber })}
                                                        </p>
                                                    )}
                                                </div>
                                            )}
                                            {!fromPhoto && blockingPending > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => goTo(steps.length - 1)}
                                                    className={cn(
                                                        'flex w-full items-start gap-2 rounded-lg border p-3 text-left text-sm transition-colors',
                                                        'border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/15',
                                                    )}
                                                >
                                                    <ListChecks className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                                                    <span>{t('review.wizardBanner', { count: blockingPending })}</span>
                                                </button>
                                            )}
                                            {renderStepReview(PATIENT_STEP)}

                                            {isClinicOrder && (
                                                <p className="text-xs text-muted-foreground">
                                                    <span className="text-destructive" aria-hidden="true">*</span> {t('wizard.missing.legend')}
                                                </p>
                                            )}

                                            <div className={FIELD_GRID}>
                                                {isClinicOrder && (
                                                    <div className={FULL_ROW}>
                                                        <StudyOrderImageFields
                                                            orderId={orderId ?? createdId ?? ''}
                                                            images={images}
                                                            pending={pendingImages}
                                                            onChange={changeImage}
                                                            frontRequired
                                                            frontError={missingText('frontRequired')}
                                                            noBack={noBack}
                                                            onNoBackChange={setNoBack}
                                                            backError={missingText('backRequired')}
                                                            disabled={isSaving}
                                                            onViewSide={panelShowsPhotos ? showImageSide : undefined}
                                                            compact={panelShowsPhotos}
                                                        />
                                                    </div>
                                                )}

                                                <div
                                                    id="so-patient"
                                                    className={cn('min-w-0 space-y-2', personRowClass)}
                                                    data-missing-field={isClinicOrder ? 'patientRequired' : 'patientNameRequired'}
                                                >
                                                    <Label className={cn('flex items-center gap-1.5 text-sm font-semibold', patientInvalid && 'text-destructive')}>
                                                        {t('person.patient')}
                                                        {isClinicOrder && <span className="text-destructive" aria-hidden="true">*</span>}
                                                        {!showPatientCard && <ReviewFlag items={patientFlags('name')} />}
                                                    </Label>
                                                    {createPatient.open ? (
                                                        <StudyOrderPersonCard tone="registering" name={t('person.newPatient')} meta={t(originalFiles.length > 0 ? 'person.newHintPhoto' : 'person.newHint')}>
                                                            <HelpScopeProvider scope="study-orders.new-patient">
                                                                <div
                                                                    ref={patientFormBoxRef}
                                                                    onFocusCapture={followField({ name: 'name', identity_document: 'document', phone: 'phone' })}
                                                                    data-missing-field="patientUnfinished"
                                                                >
                                                                    <PatientInfoTab
                                                                        variant="card"
                                                                        initialName={createPatient.name}
                                                                        initialIdentityDocument={createPatient.document}
                                                                        initialContact={{ phone: createPatient.phone, email: createPatient.email }}
                                                                        submitLabel={t('photoRead.registerPatient')}
                                                                        fieldMarks={{
                                                                            name: patientFlags('name') && <ReviewFlag items={patientFlags('name')} />,
                                                                            identity_document: patientFlags('document') && <ReviewFlag items={patientFlags('document')} />,
                                                                            phone: patientFlags('phone') && <ReviewFlag items={patientFlags('phone')} />,
                                                                        }}
                                                                        onDirtyChange={onPatientDirty}
                                                                        onSavingChange={onPatientSaving}
                                                                        onCancel={cancelPatientForm}
                                                                        onSaved={handlePatientRegistered}
                                                                        onSelectExisting={(user) => { closePatientForm(); handlePatientChange(user.id, user); }}
                                                                    />
                                                                    <div className="px-4 pb-3 empty:hidden">{renderMissing('patientUnfinished')}</div>
                                                                </div>
                                                            </HelpScopeProvider>
                                                        </StudyOrderPersonCard>
                                                    ) : showPatientCard ? (
                                                        <StudyOrderPersonCard
                                                            tone={patientId ? 'registered' : 'unregistered'}
                                                            name={patientName.trim() || t('person.noName')}
                                                            meta={showContact ? undefined : patientMeta}
                                                            badges={(
                                                                <>
                                                                    {!patientId && unregisteredBadge}
                                                                    <ReviewFlag items={patientFlags('name')} />
                                                                </>
                                                            )}
                                                            invalid={patientInvalid}
                                                            actions={(
                                                                <>
                                                                    {!patientId && canCreatePatient && (
                                                                        <Button type="button" size="sm" onClick={() => openCreatePatient('')}>
                                                                            <UserPlus className="h-4 w-4" aria-hidden="true" />
                                                                            {t('photoRead.registerPatient')}
                                                                        </Button>
                                                                    )}
                                                                    {patientId && !showContact && (
                                                                        <Button type="button" size="sm" variant="ghost" onClick={() => setEditContact(true)} title={t('person.editContactHint')}>
                                                                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                                                            {t('person.editContact')}
                                                                        </Button>
                                                                    )}
                                                                    {patientId && hasPermission(PATIENTS_PERMISSIONS.VIEW_DETAIL) && (
                                                                        <Button
                                                                            type="button"
                                                                            size="sm"
                                                                            variant="ghost"
                                                                            onClick={() => openPatientView({
                                                                                userId: patientId,
                                                                                userName: patientName,
                                                                                userEmail: patientEmail || undefined,
                                                                                userPhone: patientPhone || undefined,
                                                                            })}
                                                                        >
                                                                            {t('patientTab.openRecord')}
                                                                        </Button>
                                                                    )}
                                                                    <Button type="button" size="sm" variant="ghost" onClick={() => setSearchingPatient(true)}>
                                                                        <Search className="h-4 w-4" aria-hidden="true" />
                                                                        {patientId ? t('person.change') : t('person.searchOther')}
                                                                    </Button>
                                                                </>
                                                            )}
                                                        >
                                                            {showContact && (
                                                                <div className="p-4">
                                                                    {contactFields}
                                                                    {editContact && (
                                                                        <div className="mt-4 flex justify-end gap-2">
                                                                            <Button type="button" variant="ghost" size="sm" onClick={cancelEditContact}>{t('person.cancel')}</Button>
                                                                            <Button type="button" size="sm" onClick={() => setEditContact(false)}>{t('person.done')}</Button>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </StudyOrderPersonCard>
                                                    ) : (
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <div className="min-w-0 flex-1 basis-60">
                                                                <UserSelector
                                                                    key={searchingPatient ? 'searching' : 'pick'}
                                                                    defaultOpen={searchingPatient}
                                                                    filterType="PACIENTE"
                                                                    value={patientId}
                                                                    selectedUserName={patientName}
                                                                    showIdentityDocument
                                                                    aria-invalid={patientInvalid || undefined}
                                                                    className={cn(
                                                                        reviewFieldClass(patientFlags('name')),
                                                                        patientInvalid && 'border-destructive',
                                                                    )}
                                                                    placeholder={t('filterPlaceholder')}
                                                                    triggerText={t('person.pickPatient')}
                                                                    onValueChange={handlePatientChange}
                                                                    onRequestCreate={canCreatePatient ? openCreatePatient : undefined}
                                                                />
                                                            </div>
                                                            {searchingPatient ? (
                                                                <Button type="button" variant="ghost" onClick={() => setSearchingPatient(false)}>{t('person.cancel')}</Button>
                                                            ) : canCreatePatient && (
                                                                <Button type="button" variant="outline" onClick={() => openCreatePatient('')}>
                                                                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                                                                    {t('photoRead.registerPatient')}
                                                                </Button>
                                                            )}
                                                        </div>
                                                    )}
                                                    {renderMissing('patientRequired', 'patientNameRequired')}
                                                    {showContact && !showPatientCard && contactFields}
                                                </div>

                                                {(isClinicOrder || withoutDoctor || referringDoctorName || sourceIntakeId) && (
                                                    <div className={cn('min-w-0 space-y-4', personRowClass)}>
                                                        {isClinicOrder && (
                                                            <div id="so-doctor" className="space-y-2" data-missing-field="doctorRequired">
                                                                <Label className={cn('flex items-center gap-1.5 text-sm font-semibold', isMissing('doctorRequired') && 'text-destructive')}>
                                                                    {t('form.referringDoctor')}
                                                                    <span className="text-destructive" aria-hidden="true">*</span>
                                                                    {fromPhoto && <ReviewFlag items={reviewTargets.patientFields.get('doctor')} />}
                                                                </Label>
                                                                {createDoctor.open ? (
                                                                    <StudyOrderPersonCard tone="registering" name={t('person.newDoctor')} meta={t(originalFiles.length > 0 ? 'person.newHintPhoto' : 'person.newHint')}>
                                                                        <HelpScopeProvider scope="study-orders.new-doctor">
                                                                            <div ref={doctorFormBoxRef} onFocusCapture={followField({ name: 'doctor' })} data-missing-field="doctorUnfinished">
                                                                                <DoctorCreateForm
                                                                                    variant="card"
                                                                                    initialValues={{ name: createDoctor.name }}
                                                                                    checkLicense
                                                                                    hideSede
                                                                                    submitLabel={t('photoRead.registerDoctor')}
                                                                                    nameMark={<ReviewFlag items={patientFlags('doctor')} />}
                                                                                    onStateChange={onDoctorState}
                                                                                    onCancel={cancelDoctorForm}
                                                                                    onClose={closeDoctorForm}
                                                                                    onCreated={(doctor) => {
                                                                                        // Sin id no se lo puede elegir: queda el buscador para encontrarlo.
                                                                                        if (!doctor) { setSearchingDoctor(true); return; }
                                                                                        setWithoutDoctor(false);
                                                                                        setDoctorId(doctor.id);
                                                                                        setDoctorName(doctor.name);
                                                                                    }}
                                                                                />
                                                                                <div className="px-4 pb-3 empty:hidden">{renderMissing('doctorUnfinished')}</div>
                                                                            </div>
                                                                        </HelpScopeProvider>
                                                                    </StudyOrderPersonCard>
                                                                ) : !withoutDoctor && !searchingDoctor && (doctorId || doctorOnOrder) ? (
                                                                    <StudyOrderPersonCard
                                                                        tone={doctorId ? 'registered' : 'unregistered'}
                                                                        name={doctorId ? doctorName || t('form.referringDoctor') : doctorOnOrder}
                                                                        meta={doctorId ? undefined : t('person.onOrder')}
                                                                        badges={doctorId ? undefined : unregisteredBadge}
                                                                        invalid={isMissing('doctorRequired')}
                                                                        actions={(
                                                                            <>
                                                                                {!doctorId && canCreateDoctor && (
                                                                                    <Button type="button" size="sm" onClick={() => openCreateDoctor('')}>
                                                                                        <UserPlus className="h-4 w-4" aria-hidden="true" />
                                                                                        {t('photoRead.registerDoctor')}
                                                                                    </Button>
                                                                                )}
                                                                                <Button type="button" size="sm" variant="ghost" onClick={() => setSearchingDoctor(true)}>
                                                                                    <Search className="h-4 w-4" aria-hidden="true" />
                                                                                    {doctorId ? t('person.change') : t('person.searchOther')}
                                                                                </Button>
                                                                            </>
                                                                        )}
                                                                    />
                                                                ) : (
                                                                    <div className="flex flex-wrap items-center gap-2">
                                                                        <div className="min-w-0 flex-1 basis-60">
                                                                            <DoctorSelector
                                                                                key={searchingDoctor ? 'searching' : 'pick'}
                                                                                defaultOpen={searchingDoctor}
                                                                                value={doctorId}
                                                                                selectedDoctorName={doctorName}
                                                                                aria-invalid={isMissing('doctorRequired') || undefined}
                                                                                disabled={withoutDoctor}
                                                                                className={cn(
                                                                                    fromPhoto && reviewFieldClass(patientFlags('doctor')),
                                                                                    isMissing('doctorRequired') && 'border-destructive',
                                                                                )}
                                                                                placeholder={t('form.doctorSearch')}
                                                                                triggerText={t('form.doctorPick')}
                                                                                onValueChange={(id, doctor) => {
                                                                                    setDoctorId(id);
                                                                                    setDoctorName(doctor?.name ?? '');
                                                                                    setSearchingDoctor(false);
                                                                                }}
                                                                                onRequestCreate={canCreateDoctor ? openCreateDoctor : undefined}
                                                                                includeReferrers
                                                                            />
                                                                        </div>
                                                                        {searchingDoctor ? (
                                                                            <Button type="button" variant="ghost" onClick={() => setSearchingDoctor(false)}>{t('person.cancel')}</Button>
                                                                        ) : canCreateDoctor && !withoutDoctor && (
                                                                            <Button type="button" variant="outline" onClick={() => openCreateDoctor('')}>
                                                                                <UserPlus className="h-4 w-4" aria-hidden="true" />
                                                                                {t('photoRead.registerDoctor')}
                                                                            </Button>
                                                                        )}
                                                                    </div>
                                                                )}
                                                                {!createDoctor.open && !doctorId && (
                                                                    <>
                                                                        <div className="flex items-center gap-2">
                                                                            <Checkbox
                                                                                id="so-without-doctor"
                                                                                checked={withoutDoctor}
                                                                                onCheckedChange={(checked) => {
                                                                                    setWithoutDoctor(checked === true);
                                                                                    if (checked === true) { setDoctorId(''); setDoctorName(''); setSearchingDoctor(false); }
                                                                                }}
                                                                            />
                                                                            <Label htmlFor="so-without-doctor" className="cursor-pointer text-sm font-normal">
                                                                                {t('form.withoutDoctor')}
                                                                            </Label>
                                                                        </div>
                                                                        <p className="text-xs text-muted-foreground">{t('form.referringDoctorHelp')}</p>
                                                                    </>
                                                                )}
                                                                {renderMissing('doctorRequired')}
                                                            </div>
                                                        )}

                                                        {(withoutDoctor || referringDoctorName || sourceIntakeId) && (
                                                            <div className="space-y-1.5">
                                                                <Label htmlFor="so-referring-name" className="flex items-center gap-1.5">
                                                                    {t('form.referringDoctorName')}
                                                                    {!fromPhoto && <ReviewFlag items={reviewTargets.patientFields.get('doctor')} />}
                                                                </Label>
                                                                <Input
                                                                    id="so-referring-name"
                                                                    className={cn('h-10', !fromPhoto && reviewFieldClass(reviewTargets.patientFields.get('doctor')))}
                                                                    value={referringDoctorName}
                                                                    maxLength={200}
                                                                    onChange={(e) => setReferringDoctorName(e.target.value)}
                                                                />
                                                                <p className="text-xs text-muted-foreground">{t('form.referringDoctorNameHelp')}</p>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                {/* La clínica la necesita para confirmar; para el odontólogo es una sugerencia. */}
                                                <div className="min-w-0 space-y-2" data-missing-field="sedeRequired">
                                                    <Label htmlFor="so-sede" className={cn('flex items-center gap-1.5 text-sm font-semibold', isMissing('sedeRequired') && 'text-destructive')}>
                                                        {t('form.preferredSede')}
                                                        {isClinicOrder && <span className="text-destructive" aria-hidden="true">*</span>}
                                                    </Label>
                                                    {/* Radix avisa '' cuando cambian las opciones: no es una elección. */}
                                                    <Select value={sedeId} onValueChange={(next) => { if (next) setSedeId(next); }} disabled={isSaving}>
                                                        <SelectTrigger
                                                            id="so-sede"
                                                            className={cn(isMissing('sedeRequired') && 'border-destructive')}
                                                            aria-invalid={isMissing('sedeRequired') || undefined}
                                                            data-help-id="study-orders.field.sede"
                                                        >
                                                            <SelectValue placeholder={t('form.preferredSedePlaceholder')} />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {sedes.map((sede) => (
                                                                <SelectItem key={sede.id} value={String(sede.id)}>{sede.name}</SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                    {sedes.length === 0 ? (
                                                        <div className="flex items-center gap-2 text-sm text-destructive" role="alert">
                                                            <span>{t('form.sedesLoadError')}</span>
                                                            <Button type="button" variant="outline" size="sm" className="h-8" loading={isReloadingSedes} onClick={() => void reloadSedes()}>
                                                                {t('form.sedesRetry')}
                                                            </Button>
                                                        </div>
                                                    ) : (
                                                        <p className="text-xs text-muted-foreground">{t(isClinicOrder ? 'form.sedeRequiredHint' : 'form.preferredSedeHint')}</p>
                                                    )}
                                                    {renderMissing('sedeRequired')}
                                                </div>
                                                {isClinicOrder && (
                                                    <div className="min-w-0 space-y-2" data-missing-field="channelRequired">
                                                        <Label htmlFor="so-channel" className={cn('flex items-center gap-1.5 text-sm font-semibold', isMissing('channelRequired') && 'text-destructive')}>
                                                            {t('channel.label')}
                                                            <span className="text-destructive" aria-hidden="true">*</span>
                                                        </Label>
                                                        <Select
                                                            value={channel}
                                                            onValueChange={(next) => { if (next) setChannel(next as StudyOrderChannel); }}
                                                            disabled={isSaving || channel === 'portal'}
                                                        >
                                                            <SelectTrigger
                                                                id="so-channel"
                                                                className={cn(isMissing('channelRequired') && 'border-destructive')}
                                                                aria-invalid={isMissing('channelRequired') || undefined}
                                                                data-help-id="study-orders.field.channel"
                                                            >
                                                                <SelectValue placeholder={t('channel.placeholder')} />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                {STUDY_ORDER_CHANNELS.map((option) => (
                                                                    <SelectItem key={option} value={option}>{t(`channel.${option}`)}</SelectItem>
                                                                ))}
                                                                {channel === 'portal' && <SelectItem value="portal">{t('channel.portal')}</SelectItem>}
                                                            </SelectContent>
                                                        </Select>
                                                        <p className="text-xs text-muted-foreground">{t('channel.hint')}</p>
                                                        {renderMissing('channelRequired')}
                                                    </div>
                                                )}

                                                {(options?.delivery.length ?? 0) > 0 && (
                                                    <div className={cn('min-w-0 space-y-2', deliveryFlagClass && cn('rounded-lg border p-3', deliveryFlagClass))}>
                                                        <Label className="flex items-center gap-1.5 text-sm font-semibold">
                                                            {t('form.deliverySection')}
                                                            <ReviewFlag items={reviewTargets.patientFields.get('delivery')} />
                                                        </Label>
                                                        <div className="flex flex-wrap gap-x-5 gap-y-2">
                                                            {options?.delivery.map((option) => (
                                                                <div key={option.id} className="flex items-center gap-2">
                                                                    <Checkbox
                                                                        id={`delivery-${option.code}`}
                                                                        checked={deliveryMethods.includes(option.code)}
                                                                        onCheckedChange={() =>
                                                                            setDeliveryMethods((prev) => prev.includes(option.code)
                                                                                ? prev.filter((c) => c !== option.code)
                                                                                : [...prev, option.code])}
                                                                    />
                                                                    <Label htmlFor={`delivery-${option.code}`} className="cursor-pointer text-sm font-normal">
                                                                        {option.label}
                                                                    </Label>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                <div className={cn('min-w-0 space-y-2', (options?.delivery.length ?? 0) === 0 && FULL_ROW)}>
                                                    <Label htmlFor="so-notes" className="flex items-center text-sm font-semibold">{t('form.clinicalNotes')}</Label>
                                                    <Textarea
                                                        id="so-notes"
                                                        rows={3}
                                                        value={clinicalNotes}
                                                        placeholder={t('form.clinicalNotesPlaceholder')}
                                                        disableSpeechInput={dictation.isListening}
                                                        onChange={(e) => setClinicalNotes(e.target.value)}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                        ) : step.kind === 'section' ? (
                                        <div className="w-full space-y-4">
                                            {renderStepReview(step.section.code)}
                                            <StudyOrderSection
                                                section={step.section}
                                                serviceModifiers={modifiersBySection.get(step.section.code)?.service ?? []}
                                                sectionModifiers={modifiersBySection.get(step.section.code)?.section ?? []}
                                                regionGroup={regionGroupBySection.get(step.section.code)}
                                                textOptions={textsBySection.get(step.section.code) ?? []}
                                                textValues={texts}
                                                onTextChange={handleTextChange}
                                                selectedServiceIds={selectedIdsBySection.get(step.section.code) ?? []}
                                                onToggleService={handleToggleService}
                                                itemModifiers={selection.itemModifiers}
                                                onToggleItemModifier={handleToggleItemModifier}
                                                sectionModifierValues={selection.sectionModifiers[step.section.code] ?? {}}
                                                onToggleSectionModifier={(groupCode, code) =>
                                                    handleToggleSectionModifier(step.section.code, groupCode, code)}
                                                teeth={selection.teeth[step.section.code] ?? []}
                                                onTeethChange={(teeth) => handleTeethChange(step.section.code, teeth)}
                                                itemNotes={selection.itemNotes}
                                                onItemNoteChange={handleItemNoteChange}
                                                isDictating={dictation.isListening}
                                                defaultOpen
                                                hideHeader
                                                reviewTargets={reviewTargets}
                                            />
                                        </div>
                                        ) : (
                                        <div className="space-y-6">
                                            {fromPhoto && (
                                                <StudyOrderIssueList
                                                    items={issueItems}
                                                    groupOf={issueGroupOf}
                                                    onSelect={selectIssue}
                                                    activeId={originalFocus && !originalFocus.quiet ? originalFocus.itemId : null}
                                                />
                                            )}
                                            {orderId && !fromPhoto && effectiveReviewItems.length > 0 && (
                                                <StudyOrderReviewList
                                                    orderId={orderId ?? ''}
                                                    items={effectiveReviewItems}
                                                    canReview
                                                    onChanged={reloadReviewItems}
                                                    className="rounded-lg border p-3 sm:p-4"
                                                />
                                            )}
                                            {missingToConfirm.length > 0 ? (
                                                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm sm:p-4">
                                                    <p className="flex items-center gap-2 font-medium">
                                                        <CircleAlert className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                                                        {t('wizard.missing.title')}
                                                    </p>
                                                    <ul className="mt-2 flex flex-wrap gap-2">
                                                        {missingToConfirm.map((key) => (
                                                            <li key={key}>
                                                                <Button type="button" variant="outline" size="sm" className="h-auto min-h-8 whitespace-normal py-1 text-left" onClick={() => failMissing(key)}>
                                                                    {t(MISSING_LABEL[key])}
                                                                    <ArrowRight className="ml-1 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                                                </Button>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                    {listMissing(false).length === 0 && (
                                                        <p className="mt-2 text-xs text-muted-foreground">{t('wizard.missing.draftHint')}</p>
                                                    )}
                                                </div>
                                            ) : issueItems.length === 0 && (
                                                <p className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm" data-help-id="study-orders.wizard.all-resolved">
                                                    <CircleCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                                                    {t('wizard.missing.none')}
                                                </p>
                                            )}
                                            <StudyOrderSummary
                                                patientName={patientName}
                                                patientDocument={patientDocument}
                                                patientPhone={patientPhone}
                                                patientEmail={patientEmail}
                                                deliveryLabels={deliveryMethods.map((code) => labelForDelivery(options, code))}
                                                sections={summarySections}
                                                texts={summaryTexts}
                                                clinicalNotes={clinicalNotes}
                                                emptyLabel={isClinicOrder ? t('form.noServicesYet') : undefined}
                                                header={summaryHeader}
                                                onEdit={(code) => goTo(code === null ? 0
                                                    : Math.max(0, steps.findIndex((st) => st.kind === 'section' && st.section.code === code)))}
                                            />
                                        </div>
                                        )}
                                    </section>
                                );
                            })}
                        </div>
                    )}

                    {/* Lo que falta se avisa junto a su campo; acá, el resto de los errores. */}
                    {error && !missing && (
                        <p ref={errorRef} className="mt-4 text-sm text-destructive" role="alert">{error}</p>
                    )}
                </div>

                {/* Chatter: columna a la derecha desde xl; más angosto, cajón sobre el formulario. */}
                {orderId && chatterEnabled && showChatter && (
                    <aside
                        className={cn(
                            'absolute inset-y-0 right-0 z-30 w-full border-l bg-card shadow-xl sm:max-w-sm',
                            'xl:static xl:z-auto xl:w-[380px] xl:max-w-none xl:flex-none xl:shadow-none',
                        )}
                    >
                        <StudyOrderChatter
                            orderId={orderId}
                            refreshKey={chatterKey}
                            onClose={() => toggleChatter(false)}
                        />
                    </aside>
                )}

                </div>

                {/* Pie de navegación */}
                {/* En el celular las acciones secundarias quedan solo con ícono y los textos se acortan. */}
                <div className="flex flex-none items-center justify-between gap-2 border-t px-3 py-3 sm:px-5">
                    <Button
                        variant="ghost"
                        className="shrink-0 px-3 sm:px-4"
                        onClick={() => goTo(activeIndex - 1)}
                        disabled={isFirst || isSaving || !hasForm}
                        title={t('wizard.back')}
                    >
                        <ArrowUp className="h-4 w-4 sm:mr-2" aria-hidden="true" />
                        <span className="sr-only sm:not-sr-only">{t('wizard.back')}</span>
                    </Button>

                    {hasForm && (
                        <span className="hidden text-xs text-muted-foreground tabular-nums sm:inline">
                            {activeIndex + 1} / {steps.length}
                        </span>
                    )}

                    <div className="flex items-center gap-2">
                        {!hasForm ? null : isLast ? (
                            <>
                                <Button variant={isCreating ? 'default' : 'outline'} onClick={() => void handleSave(false)} disabled={isSaving}>
                                    {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    <span className="sm:hidden">{t('form.saveDraftShort')}</span>
                                    <span className="hidden sm:inline">{t('form.saveDraft')}</span>
                                </Button>
                                {/* Toda orden nace en borrador (RF-04): se confirma después, al revisarla. */}
                                {!isCreating && <Button
                                    onClick={requestSubmit}
                                    disabled={isSaving || blockingPending > 0}
                                    title={blockingPending > 0 ? t('review.submitBlocked', { count: blockingPending }) : undefined}
                                >
                                    <Send className="mr-2 h-4 w-4" />
                                    <span className="sm:hidden">{t('form.submitShort')}</span>
                                    <span className="hidden sm:inline">{t('form.submit')}</span>
                                </Button>}
                            </>
                        ) : (
                            <>
                                {/* Todo está en la misma página: el borrador se guarda desde cualquier sección. */}
                                <Button variant="outline" className="px-3 sm:px-4" onClick={() => void handleSave(false)} loading={isSaving}>
                                    <span className="sm:hidden">{t('form.saveDraftShort')}</span>
                                    <span className="hidden sm:inline">{t('form.saveDraft')}</span>
                                </Button>
                                <Button
                                    variant="ghost"
                                    className="px-3 sm:px-4"
                                    onClick={() => goTo(steps.length - 1)}
                                    disabled={isSaving}
                                    title={t('wizard.skipToReview')}
                                >
                                    <Check className="h-4 w-4 sm:mr-2" aria-hidden="true" />
                                    <span className="sr-only sm:not-sr-only">{t('wizard.skipToReview')}</span>
                                </Button>
                                <Button onClick={() => goTo(activeIndex + 1)} disabled={isSaving}>
                                    {t('wizard.next')}
                                    <ArrowDown className="ml-2 h-4 w-4" />
                                </Button>
                            </>
                        )}
                    </div>
                </div>
            </div>
            </OriginalsSplit>

            <AlertDialog open={doubtfulPrompt > 0} onOpenChange={(o) => { if (!o) setDoubtfulPrompt(0); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('photoRead.doubtfulTitle', { count: doubtfulPrompt })}</AlertDialogTitle>
                        <AlertDialogDescription>{t('photoRead.doubtfulDescription')}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('photoRead.doubtfulCancel')}</AlertDialogCancel>
                        <AlertDialogAction onClick={() => { setDoubtfulPrompt(0); void handleSave(false, { acceptDoubtful: true }); }}>
                            {t('photoRead.doubtfulConfirm')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Si la lectura termina con la pregunta abierta, se cierra sola: ya no hay nada que esperar. */}
            <AlertDialog open={readingPrompt && photoReading.isReading} onOpenChange={setReadingPrompt}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('photoRead.readingPrompt.title')}</AlertDialogTitle>
                        <AlertDialogDescription>{t('photoRead.readingPrompt.description')}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('photoRead.readingPrompt.wait')}</AlertDialogCancel>
                        <AlertDialogAction onClick={() => { setReadingPrompt(false); void handleSave(false, { skipReading: true }); }}>
                            {t('photoRead.readingPrompt.save')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={confirmSubmit} onOpenChange={setConfirmSubmit}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('submitDialog.title')}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('submitDialog.description')}
                            {replacesOrderNumber && (
                                <>
                                    {' '}
                                    {t('submitDialog.replaces', { number: replacesOrderNumber })}
                                </>
                            )}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('submitDialog.cancel')}</AlertDialogCancel>
                        <AlertDialogAction onClick={() => { setConfirmSubmit(false); void handleSave(true); }}>
                            {t('submitDialog.confirm')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={!!discardPrompt} onOpenChange={(o) => { if (!o) setDiscardPrompt(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{tDiscard('title')}</AlertDialogTitle>
                        <AlertDialogDescription>{tDiscard('description')}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{tDiscard('cancel')}</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            onClick={() => {
                                if (discardPrompt === 'order') closeWizard();
                                else if (discardPrompt === 'doctor') closeDoctorForm();
                                else closePatientForm();
                                setDiscardPrompt(null);
                            }}
                        >
                            {tDiscard('confirm')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </ResizableSheet>
        </ReviewActionsProvider>
        </ReviewLocateProvider>
    );
}

export default StudyOrderWizard;
