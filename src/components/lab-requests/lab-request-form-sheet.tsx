'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, ClipboardPlus, PackagePlus, Plus, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFieldArray, useForm, type FieldErrors, type FieldPath } from 'react-hook-form';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmActionDialog } from '@/components/ui/confirm-action-dialog';
import { Form } from '@/components/ui/form';
import { ResizableSheet, SheetDescription, SheetTitle } from '@/components/ui/resizable-sheet';
import { Skeleton } from '@/components/ui/skeleton';

import { DoctorCreateDialog } from '@/components/config/doctor-create-dialog';
import { PatientCreateDialog } from '@/components/patients/patient-create-dialog';
import { DictationBar, DictationButton } from '@/components/voice/dictation-bar';

import { LabRequestItemEditor } from './lab-request-item-editor';
import { LabRequestOrderStep } from './lab-request-order-step';
import { LabRequestReviewStep } from './lab-request-review-step';
import { useLabMissingText } from './lab-request-shared';
import {
  emptyLabItem, labRequestFormValues, labRequestPayload, labRequestSchema, type LabRequestFormValues,
} from './lab-request-schema';
import {
  itemStepKey, LAB_STEPS, labFieldOfMissing, LabItemTabs, labStepOf, labStepOfMissing, LabStepper,
  type LabItemTab, type LabStep, type LabStepKey, type LabStepStatus, type LabFormTarget,
} from './lab-request-wizard';
import { useLabRequestDictation } from './use-lab-request-dictation';

import { useAuth } from '@/context/AuthContext';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useInvalidSubmitToast } from '@/hooks/use-invalid-submit-toast';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage } from '@/lib/error-utils';
import { cleanLabSpecs, findLabProduct, isSpecEmpty, labFileSource, labSpecFields, newLabId } from '@/lib/lab-requests';
import { REQUEST_TIMEOUT_MS, isAbortError, isTimeoutError } from '@/services/api';
import {
  changeLabRequestStatus, fetchLabCatalog, missingFromError, saveLabRequest, uploadLabRequestFile,
} from '@/services/lab-requests';
import { getStudyOrders } from '@/services/study-orders';

import { BUSINESS_CONFIG_PERMISSIONS, LAB_REQUESTS_PERMISSIONS, PATIENTS_PERMISSIONS } from '@/constants/permissions';
import type { LabCatalog, LabFileKind, LabRequestDetail, LabRequestMissing, LabSpecifications, LabStudyOrderReferral, StudyOrderListItem, User } from '@/lib/types';

/** Archivos elegidos, por trabajo; los de toda la solicitud van con esta clave. */
const GENERAL = 'request';

type PendingFiles = Record<string, File[]>;

const DICTATION_NAMESPACE = 'LabRequestsPage.dictation';
const DICTATION_EXAMPLES = ['product', 'specs', 'teeth', 'values', 'texts', 'items', 'order', 'people', 'navigate', 'undo'] as const;

export interface LabRequestFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = alta. */
  request: LabRequestDetail | null;
  /** Alta que deriva una orden de estudio: llega con los datos de la orden. */
  referral?: LabStudyOrderReferral | null;
  /** Al editar: en qué paso y campo se abre. Por defecto, en Revisar. */
  target?: LabFormTarget | null;
  /** La solicitud quedó guardada (aunque falle algo después: la bandeja se refresca igual). */
  onSaved: (detail: LabRequestDetail) => void;
}

/**
 * Alta y edición de una solicitud de pedido, en tres pasos: Pedido → Trabajos (una pestaña por
 * trabajo) → Revisar. Ningún paso bloquea al siguiente: se guarda incompleta desde cualquiera, y
 * los pasos de arriba marcan dónde falta algo para validar.
 * Guardar son varias llamadas (datos → archivos → validar) bajo un solo bloqueo: si una falla, lo
 * anterior queda guardado y el formulario sigue abierto para reintentar el resto.
 */
export function LabRequestFormSheet(props: LabRequestFormSheetProps) {
  // Se monta de nuevo cada vez que se abre: arranca siempre limpio.
  if (!props.open) return null;
  return <LabRequestForm {...props} />;
}

function LabRequestForm({ onOpenChange, request, referral, target, onSaved }: LabRequestFormSheetProps) {
  const t = useTranslations('LabRequestsPage.form');
  const tValidation = useTranslations('LabRequestsPage.validation');
  const tPage = useTranslations('LabRequestsPage');
  const tCommon = useTranslations('Common');
  const tWizard = useTranslations('LabRequestsPage.form.wizard');
  const tItem = useTranslations('LabRequestsPage.item');
  const { toast } = useToast();
  const { sedes } = useAuth();
  const { hasPermission } = usePermissions();
  const onInvalid = useInvalidSubmitToast();

  // El id lo pone el formulario: reintentar un alta que dio timeout no la duplica.
  const [requestId] = React.useState(() => request?.id ?? newLabId());
  /** Lo último guardado (null = todavía no se guardó). */
  const [saved, setSaved] = React.useState<LabRequestDetail | null>(request);
  const [files, setFiles] = React.useState<PendingFiles>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  /** Lo que el servidor dijo que falta al validar. */
  const [serverMissing, setServerMissing] = React.useState<LabRequestMissing[]>([]);
  const [progress, setProgress] = React.useState<{ done: number; total: number } | null>(null);
  const [confirmClose, setConfirmClose] = React.useState(false);
  const [validating, setValidating] = React.useState(false);

  const form = useForm<LabRequestFormValues>({
    resolver: zodResolver(labRequestSchema(tValidation)),
    defaultValues: labRequestFormValues(request, referral),
  });
  // keyName: useFieldArray pisaría el id del trabajo con uno propio.
  const items = useFieldArray({ control: form.control, name: 'items', keyName: 'key' });
  const values = form.watch();

  // --- Catálogo -------------------------------------------------------------
  const [catalog, setCatalog] = React.useState<LabCatalog | null>(null);
  const [catalogError, setCatalogError] = React.useState<string | null>(null);
  const [catalogKey, setCatalogKey] = React.useState(0);
  React.useEffect(() => {
    const controller = new AbortController();
    setCatalogError(null);
    fetchLabCatalog({ signal: controller.signal })
      .then(setCatalog)
      .catch((e) => { if (!isAbortError(e)) setCatalogError(getErrorMessage(e)); });
    return () => controller.abort();
  }, [catalogKey]);

  // --- Odontólogo y paciente --------------------------------------------------
  const canCreateDoctor = hasPermission(BUSINESS_CONFIG_PERMISSIONS.DOCTORS_CREATE);
  const canCreatePatient = hasPermission(PATIENTS_PERMISSIONS.CREATE);
  const [createDoctor, setCreateDoctor] = React.useState<{ open: boolean; name: string }>({ open: false, name: '' });
  const [createPatient, setCreatePatient] = React.useState<{ open: boolean; name: string }>({ open: false, name: '' });

  const pickDoctor = (id: string, name: string) => {
    form.setValue('doctor_id', id, { shouldDirty: true, shouldValidate: true });
    form.setValue('doctor_name', name);
  };
  const pickPatient = (id: string, user?: User) => {
    form.setValue('patient_id', id, { shouldDirty: true });
    form.setValue('patient_name', user?.name ?? '');
    form.setValue('patient_document', user?.identity_document ?? '');
    // Otra persona, otra orden. Al derivar, la orden ya está elegida.
    if (!referral) form.setValue('study_order_id', '');
  };

  // Órdenes de Clínica Imagen del paciente, para vincular la derivación.
  const [orders, setOrders] = React.useState<StudyOrderListItem[]>([]);
  const patientId = values.patient_id;
  React.useEffect(() => {
    setOrders([]);
    if (!patientId) return;
    let cancelled = false;
    void getStudyOrders({ scope: 'clinic', patientId, limit: 50 }).then((result) => { if (!cancelled) setOrders(result.items.filter((o) => o.status !== 'draft' && o.status !== 'cancelled')); });
    return () => { cancelled = true; };
  }, [patientId]);
  const knownOrder = saved?.study_order_id
    ? { id: saved.study_order_id, number: saved.study_order_number ?? '' }
    : referral ? { id: referral.order.id, number: referral.order.order_number } : null;
  const linkedOrder = knownOrder && knownOrder.id === values.study_order_id && !orders.some((o) => o.id === knownOrder.id) ? knownOrder : null;

  // --- Qué falta para validar ------------------------------------------------
  const agreementCode = (catalog?.agreements.find((a) => String(a.id) === values.agreement_id) ?? (
    saved?.agreement && String(saved.agreement.id) === values.agreement_id ? saved.agreement : null))?.code ?? null;
  const receivedAt = React.useMemo(() => (request?.received_at ? new Date(request.received_at) : new Date()), [request]);

  // Cambiar el origen, las piezas, la cantidad o el convenio puede dejar afuera una opción ya
  // elegida. Se limpia acá y no en cada trabajo: los trabajos de otros pasos no están montados.
  React.useEffect(() => {
    if (!catalog) return;
    values.items.forEach((item, index) => {
      const product = findLabProduct(catalog, item.product_id);
      if (!product) return;
      const specifications = item.specifications as LabSpecifications;
      const clean = cleanLabSpecs(catalog, product, {
        specifications, origin: item.origin, agreement: agreementCode, teeth_count: item.teeth.length, quantity: item.quantity || 1,
      });
      if (JSON.stringify(clean) !== JSON.stringify(specifications)) form.setValue(`items.${index}.specifications`, clean, { shouldDirty: true });
    });
  }, [values.items, catalog, agreementCode, form]);

  /** Con qué está cubierto un archivo que pide un trabajo: suyo, de toda la solicitud o un link. */
  const externalLinks = values.external_links;
  const fileSource = React.useCallback((itemId: string, kind: LabFileKind) => {
    const names = (id: string, uploaded: { file_name: string }[] = []) => [...uploaded.map((a) => a.file_name), ...(files[id] ?? []).map((f) => f.name)];
    return labFileSource(
      kind,
      names(itemId, saved?.items.find((i) => i.id === itemId)?.attachments),
      names(GENERAL, saved?.attachments),
      externalLinks.some((l) => l.url.trim() && (!l.item_id || l.item_id === itemId)),
    );
  }, [files, saved, externalLinks]);

  const localMissing = React.useMemo<LabRequestMissing[]>(() => {
    const out: LabRequestMissing[] = [];
    if (!values.doctor_id) out.push({ code: 'doctor' });
    if (!values.patient_id) out.push({ code: 'patient' });
    else if (!values.patient_document.trim()) out.push({ code: 'patient_document' });
    if (!values.sede) out.push({ code: 'sede' });
    if (!values.channel) out.push({ code: 'channel' });
    if (values.items.length === 0) out.push({ code: 'items' });
    values.items.forEach((i) => { if (i.product_id == null) out.push({ code: 'product', item_id: i.id }); });
    if (!catalog) return out;

    values.items.forEach((item, index) => {
      const product = findLabProduct(catalog, item.product_id);
      if (!product) return;
      const base = { item_id: item.id, product: `${index + 1}. ${product.name}` };
      const line = {
        specifications: item.specifications as LabSpecifications, origin: item.origin, agreement: agreementCode,
        teeth_count: item.teeth.length, quantity: item.quantity,
      };
      labSpecFields(catalog, product, line).forEach(({ attribute, config }) => {
        if (config.is_required && isSpecEmpty(item.specifications[attribute.code])) out.push({ ...base, code: 'specification', label: attribute.label });
      });
      if (product.teeth_required && item.teeth.length === 0) out.push({ ...base, code: 'teeth' });
      if (!item.indications.trim()) out.push({ ...base, code: 'indications' });
      product.file_requirements.forEach((r) => {
        if (r.required && !fileSource(item.id, r.kind)) out.push({ ...base, code: 'file', kind: r.kind });
      });
    });
    return out;
  }, [values, catalog, fileSource, agreementCode]);
  const missing = localMissing.length > 0 ? localMissing : serverMissing;

  // --- Pasos -------------------------------------------------------------------
  const itemIds = values.items.map((i) => i.id);
  const stepKeys: LabStepKey[] = ['order', ...(itemIds.length > 0 ? itemIds.map(itemStepKey) : ['no-items' as const]), 'review'];
  // Derivar: el pedido viene de la orden, se arranca por los trabajos. Editar: por la revisión.
  const [active, setActive] = React.useState<LabStepKey>(() => {
    const initial = form.getValues();
    if (request) return target?.step ?? 'review';
    if (referral && initial.doctor_id && initial.items[0]) return itemStepKey(initial.items[0].id);
    return 'order';
  });
  /** Pasos por los que ya se pasó: recién ahí se marca lo que les falta. */
  const [visited, setVisited] = React.useState<ReadonlySet<LabStepKey>>(() => new Set());
  const [attempted, setAttempted] = React.useState(false);
  const showAllMissing = !!request || !!referral || attempted;

  const current: LabStepKey = stepKeys.includes(active) ? active : itemIds[0] && active === 'no-items' ? itemStepKey(itemIds[0]) : 'order';
  const currentStep = labStepOf(current);
  const currentIndex = stepKeys.indexOf(current);
  const prevStep = stepKeys[currentIndex - 1] ?? null;
  const nextStep = stepKeys[currentIndex + 1] ?? null;
  const currentItemIndex = current.startsWith('item:') ? itemIds.indexOf(current.slice(5)) : -1;

  const missingByStep = new Map<LabStepKey, LabRequestMissing[]>();
  missing.forEach((m) => {
    const key = labStepOfMissing(m, itemIds);
    missingByStep.set(key, [...(missingByStep.get(key) ?? []), m]);
  });
  const isSeen = (key: LabStepKey) => showAllMissing || visited.has(key);

  const statusOf = (key: LabStepKey, bad: boolean): LabStepStatus => ({
    state: !bad ? 'done' : isSeen(key) ? 'incomplete' : 'empty',
    missing: missingByStep.get(key)?.length ?? 0,
  });
  const itemTabs: LabItemTab[] = values.items.map((item, index) => {
    const key = itemStepKey(item.id);
    const product = catalog ? findLabProduct(catalog, item.product_id) : null;
    return {
      id: item.id,
      label: `${index + 1}. ${product?.name ?? (item.product_name || tItem('noProduct'))}`,
      ...statusOf(key, missingByStep.has(key)),
    };
  });
  const incompleteItems = itemTabs.filter((i) => i.state === 'incomplete');
  const steps: Record<LabStep, LabStepStatus> = {
    order: statusOf('order', missingByStep.has('order')),
    items: itemTabs.length === 0 ? statusOf('no-items', true) : {
      state: incompleteItems.length > 0 ? 'incomplete' : itemTabs.every((i) => i.state === 'done') ? 'done' : 'empty',
      missing: incompleteItems.reduce((n, i) => n + i.missing, 0),
    },
    // Lo que falta ya lo cuentan los otros dos.
    review: { state: missing.length === 0 && catalog ? 'done' : 'empty', missing: 0 },
  };
  /** Los campos del paso actual que hay que marcar. */
  const missingFields = new Set<string>();
  if (isSeen(current)) {
    (missingByStep.get(current) ?? []).forEach((m) => {
      missingFields.add(labFieldOfMissing(m));
      if (m.kind) missingFields.add(`file:${m.kind}`);
    });
  }

  /** Campos que se revisan al dejar un paso: avisa del formato, sin impedir avanzar. */
  const stepFields = (key: LabStepKey): FieldPath<LabRequestFormValues>[] => {
    if (key === 'order') return ['doctor_id', 'patient_name', 'patient_document', 'external_links'];
    const index = key.startsWith('item:') ? itemIds.indexOf(key.slice(5)) : -1;
    return index < 0 ? [] : [`items.${index}.product_id`, `items.${index}.quantity`];
  };

  /** Campo al que hay que llevar cuando se muestre el paso (los enlaces de lo que falta). */
  const pendingField = React.useRef<string | null>(target?.field ?? null);
  /** El último trabajo que se vio: ahí vuelve el paso Trabajos. */
  const [lastItem, setLastItem] = React.useState<LabStepKey | null>(null);

  const goTo = (key: LabStepKey, field?: string) => {
    if (key === current) return;
    pendingField.current = field ?? null;
    if (currentItemIndex >= 0) setLastItem(current);
    const fields = stepFields(current);
    if (fields.length > 0) void form.trigger(fields);
    setVisited((prev) => new Set(prev).add(current));
    setActive(key);
  };

  const goToStep = (step: LabStep) => {
    if (step === currentStep) return;
    if (step !== 'items') goTo(step);
    else goTo(lastItem && stepKeys.includes(lastItem) ? lastItem : stepKeys[1]);
  };

  // Cada paso arranca arriba (o en el campo que se fue a completar), y el foco va a su título (lectores de pantalla y teclado).
  const contentRef = React.useRef<HTMLDivElement>(null);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const firstStep = React.useRef(true);
  const focusPendingField = () => {
    const name = pendingField.current;
    const field = name ? contentRef.current?.querySelector<HTMLElement>(`[data-lab-field="${CSS.escape(name)}"]`) : null;
    // Todavía no está (falta el catálogo): queda pendiente.
    if (!field) return false;
    pendingField.current = null;
    field.scrollIntoView({ block: 'center' });
    field.querySelector<HTMLElement>('button:not([disabled]), input:not([disabled]):not([tabindex="-1"]), textarea:not([disabled])')?.focus({ preventScroll: true });
    return true;
  };
  React.useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
    if (firstStep.current) { firstStep.current = false; return; }
    if (!focusPendingField()) headingRef.current?.focus({ preventScroll: true });
  }, [current]);
  // Abierto en un campo: los de un trabajo aparecen recién con el catálogo.
  React.useEffect(() => {
    if (catalog && pendingField.current) focusPendingField();
  }, [catalog]);

  const addItem = () => {
    const item = emptyLabItem();
    items.append(item);
    goTo(itemStepKey(item.id));
  };
  const duplicateItem = (index: number) => {
    const copy = { ...form.getValues(`items.${index}`), id: newLabId() };
    items.insert(index + 1, copy);
    goTo(itemStepKey(copy.id));
  };
  const removeItem = (index: number) => {
    const id = itemIds[index];
    const neighbour = itemIds[index + 1] ?? itemIds[index - 1];
    items.remove(index);
    setFiles(({ [id]: _removed, ...rest }) => rest);
    setActive(neighbour ? itemStepKey(neighbour) : 'no-items');
  };

  /** Guardar con un error en un paso que no se ve: se lleva al paso del primer error. */
  const handleInvalid = (errors: FieldErrors<LabRequestFormValues>) => {
    let target: LabStepKey | null = null;
    if (errors.doctor_id || errors.patient_name || errors.patient_document) target = 'order';
    else if (errors.items) {
      const list = errors.items as unknown as unknown[];
      const index = Array.isArray(list) ? list.findIndex(Boolean) : -1;
      if (itemIds[index]) target = itemStepKey(itemIds[index]);
    }
    if (!target && errors.external_links) target = 'order';
    if (target) {
      setVisited((prev) => new Set(prev).add(current));
      setActive(target);
    }
    onInvalid(errors);
  };

  // --- Guardar ---------------------------------------------------------------
  const pendingCount = Object.values(files).reduce((n, list) => n + list.length, 0);
  const isDirty = form.formState.isDirty || pendingCount > 0;

  /** Los datos ya quedaron guardados y lo que falló fue un archivo o la validación. */
  const savedThisRun = React.useRef(false);
  const save = useAsyncAction(
    async (data: LabRequestFormValues, validate: boolean) => {
      savedThisRun.current = false;
      setSubmitError(null);
      setServerMissing([]);
      let detail = await saveLabRequest(labRequestPayload(requestId, saved?.version ?? null, data), { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
      setSaved(detail);
      onSaved(detail);
      savedThisRun.current = true;
      // Lo guardado pasa a ser el punto de partida: si falla un archivo, no se pierde ni se repite.
      form.reset(data);

      const itemIds = new Set(data.items.map((i) => i.id));
      const queue = Object.entries(files).flatMap(([key, list]) => list.map((file) => ({ key, file })));
      for (const [index, { key, file }] of queue.entries()) {
        setProgress({ done: index, total: queue.length });
        detail = await uploadLabRequestFile(requestId, file, itemIds.has(key) ? key : null, { timeoutMs: REQUEST_TIMEOUT_MS.longRunning });
        setSaved(detail);
        onSaved(detail);
        setFiles((prev) => ({ ...prev, [key]: (prev[key] ?? []).filter((f) => f !== file) }));
      }
      setProgress(null);

      if (validate) {
        detail = await changeLabRequestStatus(requestId, 'validated', undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
        onSaved(detail);
      }
      return detail;
    },
    {
      onSuccess: (detail) => {
        toast({ title: t(detail.status === 'validated' ? 'savedValidated' : 'savedToast', { number: detail.request_number }) });
        onOpenChange(false);
      },
      onError: (error) => {
        setProgress(null);
        setServerMissing(missingFromError(error) ?? []);
        const message = isTimeoutError(error) ? tCommon('timeoutError') : getErrorMessage(error) || tCommon('genericError');
        setSubmitError(savedThisRun.current ? t('savedPartial', { error: message }) : message);
      },
      showErrorToast: false,
    },
  );
  const busy = save.isPending;

  // --- Dictado ----------------------------------------------------------------
  const missingText = useLabMissingText();
  const dictationCatalog = React.useMemo(() => (catalog ? { catalog, sedes } : null), [catalog, sedes]);
  /** Lleva la vista al campo que cambió el dictado, sin perder el paso si ya se está ahí. */
  const revealField = (field: string | undefined) => {
    if (!field) return;
    requestAnimationFrame(() => contentRef.current?.querySelector<HTMLElement>(`[data-lab-field="${CSS.escape(field)}"]`)?.scrollIntoView({ block: 'nearest' }));
  };
  const dictation = useLabRequestDictation({
    enabled: !busy,
    catalog: dictationCatalog,
    getValues: () => form.getValues(),
    setValues: (next) => {
      const now = form.getValues();
      (Object.keys(next) as (keyof LabRequestFormValues)[]).forEach((key) => {
        if (JSON.stringify(now[key]) !== JSON.stringify(next[key])) form.setValue(key, next[key], { shouldDirty: true });
      });
    },
    agreementCode,
    activeItemId: currentItemIndex >= 0 ? itemIds[currentItemIndex] : null,
    onNavigate: (to) => {
      if (to.step !== current) goTo(to.step, to.field);
      else revealField(to.field);
    },
    onCommand: (command) => {
      switch (command.kind) {
        case 'next': if (!nextStep) return false; goTo(nextStep); return true;
        case 'previous': if (!prevStep) return false; goTo(prevStep); return true;
        case 'step': if (command.step === currentStep) return true; goToStep(command.step); return true;
        case 'item': {
          const id = form.getValues('items')[command.number - 1]?.id;
          if (!id) return false;
          goTo(itemStepKey(id));
          return true;
        }
      }
    },
    describeMissing: () => {
      const shown = missing.slice(0, 4).map((m) => missingText(m, true));
      return missing.length > shown.length ? `${shown.join(' · ')} ${tWizard('andMore', { count: missing.length - shown.length })}` : shown.join(' · ');
    },
    fixedPeople: { doctor: !!referral?.order.doctor_id, patient: !!referral?.order.patient_id },
    keepStudyOrder: !!referral,
    canRegister: { patient: canCreatePatient, doctor: canCreateDoctor },
    onRegister: (role, name) => (role === 'patient' ? setCreatePatient({ open: true, name }) : setCreateDoctor({ open: true, name })),
  });

  const submit = (validate: boolean) => {
    setValidating(validate);
    setAttempted(true);
    void form.handleSubmit((data) => save.run(data, validate), handleInvalid)();
  };

  const requestClose = (next: boolean) => {
    if (next || busy) return;
    if (isDirty) setConfirmClose(true);
    else onOpenChange(false);
  };

  // Cerrar o recargar la pestaña con cambios sin guardar.
  React.useEffect(() => {
    if (!isDirty && !busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty, busy]);

  // En Pipeline primero hay que recibirla.
  const canValidate = saved?.status !== 'pipeline' && hasPermission(LAB_REQUESTS_PERMISSIONS.VALIDATE);
  // De quién es, a la vista en todos los pasos.
  const context = [values.doctor_name, values.patient_name, values.patient_document && `${t('patientDocument')} ${values.patient_document}`].filter(Boolean).join(' · ');
  const agreement = catalog?.agreements.find((a) => String(a.id) === values.agreement_id)
    ?? (saved?.agreement && String(saved.agreement.id) === values.agreement_id ? saved.agreement : null);
  // El convenio guardado se ofrece aunque ya no esté en el catálogo.
  const agreements = catalog && (saved?.agreement && !catalog.agreements.some((a) => a.id === saved.agreement?.id)
    ? [...catalog.agreements, saved.agreement] : catalog.agreements);

  return (
    <ResizableSheet
      open
      onOpenChange={requestClose}
      defaultWidth={1080}
      minWidth={560}
      maxWidth={1500}
      storageKey="lab-request-form-width"
      defaultFullscreen
      disableEscapeClose
    >
      <div className="flex h-full flex-col overflow-hidden bg-card [container-type:inline-size]">
        <div className="flex flex-none items-center gap-3 border-b px-4 py-3 pr-14 sm:px-5 sm:py-4 md:pr-28">
          <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary sm:grid">
            <ClipboardPlus className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <SheetTitle className="truncate text-base font-semibold text-foreground">
              {saved ? t('titleEdit', { number: saved.request_number }) : referral ? t('titleReferral', { number: referral.order.order_number }) : t('titleNew')}
            </SheetTitle>
            <SheetDescription className="truncate text-sm text-muted-foreground">{context || t('description')}</SheetDescription>
          </div>
          <LabStepper variant="inline" steps={steps} current={currentStep} onSelect={goToStep} className="hidden [@container_(min-width:64rem)]:flex" />
          <DictationButton dictation={dictation} namespace={DICTATION_NAMESPACE} helpId="lab-requests.btn.dictate" disabled={busy || !catalog} />
        </div>
        <LabStepper variant="bar" steps={steps} current={currentStep} onSelect={goToStep} className="[@container_(min-width:64rem)]:hidden" />
        <DictationBar dictation={dictation} namespace={DICTATION_NAMESPACE} examples={DICTATION_EXAMPLES} testId="lab-request-dictation" helpId="lab-requests.section.dictation" />

        {catalogError && (
          <Alert variant="destructive" className="m-4 w-auto">
            <TriangleAlert className="h-4 w-4" />
            <AlertDescription className="flex flex-wrap items-center gap-3">
              <span>{t('catalogError')} {catalogError}</span>
              <Button size="sm" variant="outline" onClick={() => setCatalogKey((k) => k + 1)}>{tPage('retry')}</Button>
            </AlertDescription>
          </Alert>
        )}

        <Form {...form}>
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); submit(false); }}
          >
            {currentItemIndex >= 0 && (
              <LabItemTabs
                items={itemTabs}
                activeId={itemIds[currentItemIndex]}
                onSelect={(id) => goTo(itemStepKey(id))}
                onAdd={addItem}
                onDuplicate={() => duplicateItem(currentItemIndex)}
                onRemove={() => removeItem(currentItemIndex)}
                disabled={busy || !catalog}
              />
            )}

            {/* relative: los controles ocultos (absolute) no deben agrandar el panel de afuera. */}
            <div ref={contentRef} className="relative min-h-0 flex-1 overflow-y-auto [&_input:not(.sr-only)]:h-10">
              <div className="mx-auto max-w-7xl p-4 sm:p-6">
                <h2 ref={headingRef} tabIndex={-1} className="sr-only">
                  {tWizard('stepOf', { current: LAB_STEPS.indexOf(currentStep) + 1, total: LAB_STEPS.length })}
                  {': '}{currentItemIndex >= 0 ? itemTabs[currentItemIndex].label : tWizard(`step.${currentStep}`)}
                </h2>

                {current === 'order' && (
                  <LabRequestOrderStep
                    referral={referral ?? null}
                    agreements={agreements}
                    orders={orders}
                    linkedOrder={linkedOrder}
                    files={files[GENERAL] ?? []}
                    existingFiles={saved?.attachments ?? []}
                    onFilesChange={(list) => setFiles((prev) => ({ ...prev, [GENERAL]: list }))}
                    onPickDoctor={pickDoctor}
                    onPickPatient={pickPatient}
                    onCreateDoctor={canCreateDoctor ? (name) => setCreateDoctor({ open: true, name }) : undefined}
                    onCreatePatient={canCreatePatient ? (name) => setCreatePatient({ open: true, name }) : undefined}
                    missingFields={missingFields}
                    disabled={busy}
                    isDictating={dictation.isListening}
                  />
                )}

                {currentItemIndex >= 0 && !catalog && !catalogError && <Skeleton className="h-64 w-full" />}
                {currentItemIndex >= 0 && catalog && (
                  <LabRequestItemEditor
                    key={values.items[currentItemIndex].id}
                    index={currentItemIndex}
                    item={values.items[currentItemIndex]}
                    catalog={catalog}
                    agreementCode={agreementCode}
                    receivedAt={receivedAt}
                    files={files[values.items[currentItemIndex].id] ?? []}
                    existingFiles={saved?.items.find((i) => i.id === values.items[currentItemIndex].id)?.attachments ?? []}
                    onFilesChange={(list) => setFiles((prev) => ({ ...prev, [itemIds[currentItemIndex]]: list }))}
                    fileSource={(kind) => fileSource(itemIds[currentItemIndex], kind)}
                    missingFields={missingFields}
                    disabled={busy}
                    isDictating={dictation.isListening}
                  />
                )}

                {current === 'no-items' && (
                  <div className="grid place-items-center gap-3 rounded-xl border border-dashed p-8 text-center">
                    <PackagePlus className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
                    <p className="text-sm text-muted-foreground">{tWizard('noItems')}</p>
                    <Button type="button" data-help-id="lab-requests.btn.add-item" className="gap-1.5" onClick={addItem} disabled={busy || !catalog}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      {t('addItem')}
                    </Button>
                  </div>
                )}

                {current === 'review' && (
                  <LabRequestReviewStep
                    values={values}
                    catalog={catalog}
                    missing={missing}
                    sedeName={sedes.find((x) => String(x.id) === values.sede)?.name ?? ''}
                    agreementName={agreement?.name ?? null}
                    studyOrderNumber={values.study_order_id
                      ? orders.find((o) => o.id === values.study_order_id)?.order_number ?? (linkedOrder?.id === values.study_order_id ? linkedOrder.number : null) ?? knownOrder?.number ?? null
                      : null}
                    generalFileCount={(saved?.attachments.length ?? 0) + (files[GENERAL]?.length ?? 0)}
                    itemFileCount={(id) => (saved?.items.find((i) => i.id === id)?.attachments.length ?? 0) + (files[id]?.length ?? 0)}
                    onGo={goTo}
                  />
                )}
              </div>
            </div>

            <div className="flex-none border-t bg-card px-4 py-3">
              {submitError && <p role="alert" className="mb-2 text-sm text-destructive">{submitError}</p>}
              {progress && <p className="mb-2 text-sm text-muted-foreground">{t('uploading', { current: progress.done + 1, total: progress.total })}</p>}
              <div className="flex items-center justify-end gap-2">
                {/* En el celular se cierra con la X. */}
                <Button type="button" variant="ghost" className="hidden sm:inline-flex" onClick={() => requestClose(false)} disabled={busy}>{t('cancel')}</Button>
                <p className="mr-auto hidden min-w-0 text-xs text-muted-foreground sm:block">
                  {current !== 'review' && <><span className="text-destructive" aria-hidden="true">*</span> {tWizard('requiredLegend')}</>}
                </p>
                {prevStep && (
                  <Button type="button" variant="outline" className="mr-auto gap-1.5 px-3 sm:mr-0 sm:px-4" onClick={() => goTo(prevStep)} disabled={busy}>
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span className="sr-only sm:not-sr-only">{tWizard('back')}</span>
                  </Button>
                )}
                <Button
                  type="submit"
                  data-help-id="lab-requests.btn.save"
                  className="px-3 sm:px-4"
                  variant={current === 'review' && !(canValidate && localMissing.length === 0) ? 'default' : 'outline'}
                  loading={busy && !validating}
                  disabled={busy || !catalog}
                >
                  {t('save')}
                </Button>
                {current === 'review' ? (
                  canValidate && (
                    <Button type="button" data-help-id="lab-requests.btn.save-validate" className="px-3 sm:px-4" onClick={() => submit(true)} loading={busy && validating} disabled={busy || !catalog || localMissing.length > 0} title={localMissing.length > 0 ? t('missingHint') : undefined}>
                      {t('saveValidate')}
                    </Button>
                  )
                ) : (
                  <Button type="button" data-help-id="lab-requests.btn.next" className="gap-1.5 px-3 sm:px-4" onClick={() => nextStep && goTo(nextStep)} disabled={!nextStep || busy}>
                    <span>{tWizard('next')}{currentItemIndex >= 0 && nextStep !== 'review' && <span className="hidden sm:inline"> {tWizard('nextItem')}</span>}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </div>
          </form>
        </Form>
      </div>

      <PatientCreateDialog
        open={createPatient.open}
        onOpenChange={(open) => setCreatePatient((s) => ({ ...s, open }))}
        initialName={createPatient.name}
        showCancelAction
        onCreated={(user) => pickPatient(user.id, user)}
        onSelectExisting={(user) => pickPatient(user.id, user)}
      />
      <DoctorCreateDialog
        open={createDoctor.open}
        onOpenChange={(open) => setCreateDoctor((s) => ({ ...s, open }))}
        initialValues={{ name: createDoctor.name }}
        checkLicense
        hideSede
        onCreated={(doctor) => { if (doctor) pickDoctor(doctor.id, doctor.name); }}
      />
      <ConfirmActionDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title={t('discardTitle')}
        description={t('discardDescription')}
        cancelLabel={t('discardCancel')}
        confirmLabel={t('discardConfirm')}
        onConfirm={() => { setConfirmClose(false); onOpenChange(false); }}
        isPending={false}
      />
    </ResizableSheet>
  );
}
