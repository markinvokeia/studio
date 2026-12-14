'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, ClipboardPlus, Link2, PackagePlus, Plus, Trash2, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFieldArray, useForm, type FieldErrors, type FieldPath } from 'react-hook-form';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmActionDialog } from '@/components/ui/confirm-action-dialog';
import { DatePickerInput } from '@/components/ui/date-picker';
import { DoctorSelector } from '@/components/ui/doctor-selector';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { ResizableSheet, SheetDescription, SheetTitle } from '@/components/ui/resizable-sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { UserSelector } from '@/components/ui/user-selector';

import { DoctorCreateDialog } from '@/components/config/doctor-create-dialog';
import { PatientCreateDialog } from '@/components/patients/patient-create-dialog';

import { LabRequestFilePicker } from './lab-request-files';
import { LabRequestItemEditor } from './lab-request-item-editor';
import { LabRequestReviewStep } from './lab-request-review-step';
import {
  emptyLabItem, LAB_SEDE, labRequestFormValues, labRequestPayload, labRequestSchema, type LabRequestFormValues,
} from './lab-request-schema';
import {
  itemStepKey, LabStepMissingNote, labStepOfMissing, LabWizardRail, type LabStepKey, type LabStepState, type LabWizardStep,
} from './lab-request-wizard';
import { LabDoctorSegment } from './lab-doctor-segment';

import { useAuth } from '@/context/AuthContext';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useInvalidSubmitToast } from '@/hooks/use-invalid-submit-toast';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage } from '@/lib/error-utils';
import { cleanLabSpecs, findLabProduct, isSpecEmpty, labFileKind, labSpecFields, newLabId } from '@/lib/lab-requests';
import { REQUEST_TIMEOUT_MS, isAbortError, isTimeoutError } from '@/services/api';
import {
  changeLabRequestStatus, fetchLabCatalog, missingFromError, saveLabRequest, uploadLabRequestFile,
} from '@/services/lab-requests';
import { getStudyOrders } from '@/services/study-orders';

import { BUSINESS_CONFIG_PERMISSIONS, LAB_REQUESTS_PERMISSIONS, PATIENTS_PERMISSIONS } from '@/constants/permissions';
import type { LabCatalog, LabRequestDetail, LabRequestMissing, LabSpecifications, LabStudyOrderReferral, StudyOrderListItem, User } from '@/lib/types';

const CHANNELS = ['whatsapp', 'phone', 'email', 'in_person', 'ci_referral'] as const;
const NONE = '__none__';
/** Archivos elegidos, por trabajo; los de toda la solicitud van con esta clave. */
const GENERAL = 'request';

type PendingFiles = Record<string, File[]>;

export interface LabRequestFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = alta. */
  request: LabRequestDetail | null;
  /** Alta que deriva una orden de estudio: llega con los datos de la orden. */
  referral?: LabStudyOrderReferral | null;
  /** La solicitud quedó guardada (aunque falle algo después: la bandeja se refresca igual). */
  onSaved: (detail: LabRequestDetail) => void;
}

/**
 * Alta y edición de una solicitud de pedido, como un asistente de pasos: odontólogo y paciente →
 * un paso por trabajo → pedido y archivos → revisión. Ningún paso bloquea al siguiente: se guarda
 * incompleta desde cualquier paso, y el riel marca dónde falta algo para validar.
 * Guardar son varias llamadas (datos → archivos → validar) bajo un solo bloqueo: si una falla, lo
 * anterior queda guardado y el formulario sigue abierto para reintentar el resto.
 */
export function LabRequestFormSheet(props: LabRequestFormSheetProps) {
  // Se monta de nuevo cada vez que se abre: arranca siempre limpio.
  if (!props.open) return null;
  return <LabRequestForm {...props} />;
}

function LabRequestForm({ onOpenChange, request, referral, onSaved }: LabRequestFormSheetProps) {
  const t = useTranslations('LabRequestsPage.form');
  const tValidation = useTranslations('LabRequestsPage.validation');
  const tChannel = useTranslations('LabRequestsPage.channel');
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
  const links = useFieldArray({ control: form.control, name: 'external_links', keyName: 'key' });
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

  const localMissing = React.useMemo<LabRequestMissing[]>(() => {
    const out: LabRequestMissing[] = [];
    if (!values.doctor_id) out.push({ code: 'doctor' });
    if (!values.patient_id) out.push({ code: 'patient' });
    else if (!values.patient_document.trim()) out.push({ code: 'patient_document' });
    if (!values.sede) out.push({ code: 'sede' });
    if (!values.channel) out.push({ code: 'channel' });
    if (!values.items.some((i) => i.product_id != null)) out.push({ code: 'items' });
    if (!catalog) return out;

    const names = (id: string, uploaded: { file_name: string }[]) => [...uploaded.map((a) => a.file_name), ...(files[id] ?? []).map((f) => f.name)];
    const general = names(GENERAL, saved?.attachments ?? []);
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
      const kinds = [...general, ...names(item.id, saved?.items.find((i) => i.id === item.id)?.attachments ?? [])].map(labFileKind);
      const hasLink = values.external_links.some((l) => l.url.trim() && (!l.item_id || l.item_id === item.id));
      product.file_requirements.forEach((r) => {
        if (!r.required || kinds.includes(r.kind)) return;
        if (hasLink && (r.kind === 'stl' || r.kind === 'dicom' || r.kind === 'link')) return;
        out.push({ ...base, code: 'file', kind: r.kind });
      });
    });
    return out;
  }, [values, catalog, files, saved, agreementCode]);
  const missing = localMissing.length > 0 ? localMissing : serverMissing;

  // --- Pasos -------------------------------------------------------------------
  const itemIds = values.items.map((i) => i.id);
  const stepKeys: LabStepKey[] = ['people', ...(itemIds.length > 0 ? itemIds.map(itemStepKey) : ['no-items' as const]), 'order', 'review'];
  // Derivar: odontólogo y paciente vienen de la orden, se arranca por los trabajos. Editar: por la revisión.
  const [active, setActive] = React.useState<LabStepKey>(() => {
    const initial = form.getValues();
    if (request) return 'review';
    if (referral && initial.doctor_id && initial.items[0]) return itemStepKey(initial.items[0].id);
    return 'people';
  });
  /** Pasos por los que ya se pasó: recién ahí se marca lo que les falta. */
  const [visited, setVisited] = React.useState<ReadonlySet<LabStepKey>>(() => new Set());
  const [attempted, setAttempted] = React.useState(false);
  const showAllMissing = !!request || !!referral || attempted;

  const current: LabStepKey = stepKeys.includes(active) ? active : itemIds[0] && active === 'no-items' ? itemStepKey(itemIds[0]) : 'people';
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

  const wizardSteps: LabWizardStep[] = stepKeys.map((key) => {
    const stepMissing = missingByStep.get(key) ?? [];
    let label: string;
    let kind: LabWizardStep['kind'];
    let bad = stepMissing.length > 0;
    if (key.startsWith('item:')) {
      const index = itemIds.indexOf(key.slice(5));
      const item = values.items[index];
      const product = catalog ? findLabProduct(catalog, item.product_id) : null;
      kind = 'item';
      label = `${index + 1}. ${product?.name ?? (item.product_name || tItem('noProduct'))}`;
      bad = bad || item.product_id == null;
    } else if (key === 'review') {
      kind = 'review';
      label = tWizard('review');
      bad = missing.length > 0 || !catalog;
    } else {
      kind = key as 'people' | 'no-items' | 'order';
      label = key === 'people' ? t('sectionPeople') : key === 'order' ? t('sectionOrder') : tWizard('noItemsStep');
      bad = bad || key === 'no-items';
    }
    const state: LabStepState = !bad ? 'done' : isSeen(key) ? 'incomplete' : 'empty';
    return { key, kind, label, state, missing: key === 'review' ? missing.length : stepMissing.length };
  });

  /** Campos que se revisan al dejar un paso: avisa del formato, sin impedir avanzar. */
  const stepFields = (key: LabStepKey): FieldPath<LabRequestFormValues>[] => {
    if (key === 'people') return ['doctor_id', 'patient_name', 'patient_document'];
    if (key === 'order') return ['external_links'];
    const index = key.startsWith('item:') ? itemIds.indexOf(key.slice(5)) : -1;
    return index < 0 ? [] : [`items.${index}.product_id`, `items.${index}.quantity`];
  };

  const goTo = (key: LabStepKey) => {
    if (key === current) return;
    const fields = stepFields(current);
    if (fields.length > 0) void form.trigger(fields);
    setVisited((prev) => new Set(prev).add(current));
    setActive(key);
  };

  // Cada paso arranca arriba, y el foco va a su título (lectores de pantalla y teclado).
  const contentRef = React.useRef<HTMLDivElement>(null);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const firstStep = React.useRef(true);
  React.useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
    if (firstStep.current) { firstStep.current = false; return; }
    headingRef.current?.focus({ preventScroll: true });
  }, [current]);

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
    if (errors.doctor_id || errors.patient_name || errors.patient_document) target = 'people';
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

  const canValidate = hasPermission(LAB_REQUESTS_PERMISSIONS.VALIDATE);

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
      <div className="flex h-full flex-col overflow-hidden bg-card">
        <div className="flex flex-none items-center gap-3 border-b px-4 py-3 pr-14 sm:px-5 sm:py-4 md:pr-28">
          <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary sm:grid">
            <ClipboardPlus className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <SheetTitle className="truncate text-base font-semibold text-foreground">
              {saved ? t('titleEdit', { number: saved.request_number }) : referral ? t('titleReferral', { number: referral.order.order_number }) : t('titleNew')}
            </SheetTitle>
            <SheetDescription className="truncate text-sm text-muted-foreground">{t(!saved && referral ? 'descriptionReferral' : 'description')}</SheetDescription>
          </div>
        </div>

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
            <div className="flex min-h-0 flex-1 flex-col md:flex-row">
              <LabWizardRail steps={wizardSteps} active={current} onSelect={goTo} onAddItem={addItem} disabled={busy || !catalog} />

              {/* relative: los controles ocultos (absolute) no deben agrandar el panel de afuera. */}
              <div ref={contentRef} className="relative min-h-0 flex-1 overflow-y-auto">
                <div className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
                  <div className="space-y-0.5">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground tabular-nums">
                      {tWizard('stepOf', { current: currentIndex + 1, total: stepKeys.length })}
                    </p>
                    <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold outline-none">
                      {currentItemIndex >= 0
                        ? tWizard('itemTitle', { current: currentItemIndex + 1, total: itemIds.length })
                        : wizardSteps[currentIndex]?.label}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {tWizard(currentItemIndex >= 0 ? 'hintItem' : current === 'people' ? 'hintPeople' : current === 'order' ? 'hintOrder' : current === 'review' ? 'hintReview' : 'hintNoItems')}
                    </p>
                  </div>

                  {current !== 'review' && isSeen(current) && <LabStepMissingNote missing={missingByStep.get(current) ?? []} />}

                  {current === 'people' && (
                    <div data-help-id="lab-requests.step.people" className="grid gap-4 sm:grid-cols-2">
                      <FormField
                        control={form.control}
                        name="doctor_id"
                        render={({ field }) => (
                          <FormItem className="mb-0">
                            <FormLabel>{t('doctor')}</FormLabel>
                            <FormControl>
                              <DoctorSelector
                                includeReferrers
                                value={field.value}
                                selectedDoctorName={values.doctor_name}
                                onValueChange={(id, doctor) => pickDoctor(id, doctor?.name ?? '')}
                                onRequestCreate={canCreateDoctor ? (name) => setCreateDoctor({ open: true, name }) : undefined}
                                placeholder={t('doctorSearch')}
                                triggerText={t('doctorPick')}
                                className="w-full"
                                // El de la orden: el servidor no admite otro.
                                disabled={busy || !!referral?.order.doctor_id}
                              />
                            </FormControl>
                            {field.value && <LabDoctorSegment doctorId={field.value} disabled={busy} />}
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="patient_id"
                        render={({ field }) => (
                          <FormItem className="mb-0">
                            <FormLabel>{t('patient')}</FormLabel>
                            <FormControl>
                              <UserSelector
                                filterType="PACIENTE"
                                showIdentityDocument
                                value={field.value}
                                selectedUserName={field.value ? values.patient_name : ''}
                                onValueChange={pickPatient}
                                onRequestCreate={canCreatePatient ? (name) => setCreatePatient({ open: true, name }) : undefined}
                                placeholder={t('patientSearch')}
                                triggerText={t('patientPick')}
                                className="w-full"
                                disabled={busy || !!referral?.order.patient_id}
                              />
                            </FormControl>
                            {!field.value && <FormDescription className="text-xs">{t('patientHint')}</FormDescription>}
                          </FormItem>
                        )}
                      />
                      {!values.patient_id && (
                        <FormField
                          control={form.control}
                          name="patient_name"
                          render={({ field }) => (
                            <FormItem className="mb-0">
                              <FormLabel>{t('patientName')}</FormLabel>
                              <FormControl><Input {...field} disabled={busy} /></FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )}
                      <FormField
                        control={form.control}
                        name="patient_document"
                        render={({ field }) => (
                          <FormItem className="mb-0">
                            <FormLabel>{t('patientDocument')}</FormLabel>
                            <FormControl><Input {...field} disabled={busy} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  )}

                  {currentItemIndex >= 0 && !catalog && !catalogError && <Skeleton className="h-64 w-full" />}
                  {currentItemIndex >= 0 && catalog && values.items[currentItemIndex] && (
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
                      onDuplicate={() => duplicateItem(currentItemIndex)}
                      onRemove={() => removeItem(currentItemIndex)}
                      disabled={busy}
                    />
                  )}

                  {current === 'no-items' && (
                    <div className="grid place-items-center gap-3 rounded-xl border border-dashed p-8 text-center">
                      <PackagePlus className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
                      <p className="text-sm text-muted-foreground">{tWizard('noItems')}</p>
                      <Button type="button" className="gap-1.5" onClick={addItem} disabled={busy || !catalog}>
                        <Plus className="h-4 w-4" />
                        {t('addItem')}
                      </Button>
                    </div>
                  )}

                  {current === 'order' && (
                    <div data-help-id="lab-requests.step.order" className="space-y-6">
                      <section className="space-y-3">
                        <h3 className="text-sm font-semibold">{tWizard('orderData')}</h3>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <FormField
                            control={form.control}
                            name="sede"
                            render={({ field }) => (
                              <FormItem className="mb-0">
                                <FormLabel>{t('sede')}</FormLabel>
                                <Select value={field.value} onValueChange={(v) => { if (v) field.onChange(v); }} disabled={busy}>
                                  <FormControl><SelectTrigger><SelectValue placeholder={t('pick')} /></SelectTrigger></FormControl>
                                  <SelectContent>
                                    <SelectItem value={LAB_SEDE}>{tPage('laboratory')}</SelectItem>
                                    {sedes.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                                  </SelectContent>
                                </Select>
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="channel"
                            render={({ field }) => (
                              <FormItem className="mb-0">
                                <FormLabel>{t('channel')}</FormLabel>
                                <Select value={field.value} onValueChange={(v) => { if (v) field.onChange(v); }} disabled={busy}>
                                  <FormControl><SelectTrigger><SelectValue placeholder={t('pick')} /></SelectTrigger></FormControl>
                                  <SelectContent>
                                    {CHANNELS.map((c) => <SelectItem key={c} value={c}>{tChannel(c)}</SelectItem>)}
                                  </SelectContent>
                                </Select>
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="required_date"
                            render={({ field }) => (
                              <FormItem className="mb-0">
                                <FormLabel>{t('requiredDate')}</FormLabel>
                                <FormControl><DatePickerInput value={field.value} onChange={(v) => field.onChange(v ?? '')} disabled={busy} /></FormControl>
                                <FormDescription className="text-xs">{t('requiredDateHint')}</FormDescription>
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="agreement_id"
                            render={({ field }) => (
                              <FormItem className="mb-0">
                                <FormLabel>{t('agreement')}</FormLabel>
                                <Select value={field.value || NONE} onValueChange={(v) => { if (v) field.onChange(v === NONE ? '' : v); }} disabled={busy || !catalog}>
                                  <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                                  <SelectContent>
                                    <SelectItem value={NONE}>{t('agreementNone')}</SelectItem>
                                    {(catalog?.agreements ?? []).map((a) => <SelectItem key={a.id} value={String(a.id)}>{a.name}</SelectItem>)}
                                    {saved?.agreement && !catalog?.agreements.some((a) => a.id === saved.agreement?.id) && (
                                      <SelectItem value={String(saved.agreement.id)}>{saved.agreement.name}</SelectItem>
                                    )}
                                  </SelectContent>
                                </Select>
                              </FormItem>
                            )}
                          />
                          {(orders.length > 0 || linkedOrder) && (
                            <FormField
                              control={form.control}
                              name="study_order_id"
                              render={({ field }) => (
                                <FormItem className="mb-0">
                                  <FormLabel>{t('studyOrder')}</FormLabel>
                                  <Select
                                    value={field.value || NONE}
                                    onValueChange={(v) => {
                                      if (!v) return;
                                      field.onChange(v === NONE ? '' : v);
                                      if (v !== NONE && !form.getValues('channel')) form.setValue('channel', 'ci_referral', { shouldDirty: true });
                                    }}
                                    disabled={busy || !!referral}
                                  >
                                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                                    <SelectContent>
                                      <SelectItem value={NONE}>{t('studyOrderNone')}</SelectItem>
                                      {linkedOrder && <SelectItem value={linkedOrder.id}>{linkedOrder.number}</SelectItem>}
                                      {orders.map((o) => <SelectItem key={o.id} value={o.id}>{o.order_number}</SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                </FormItem>
                              )}
                            />
                          )}
                        </div>
                      </section>
                      <section className="space-y-4">
                        <h3 className="text-sm font-semibold">{tWizard('orderFiles')}</h3>
                        <div className="space-y-1.5">
                          <p className="text-sm font-medium">{t('generalFiles')}</p>
                          <p className="text-xs text-muted-foreground">{t('generalFilesHint')}</p>
                          <LabRequestFilePicker
                            helpId="lab-requests.btn.add-file"
                            files={files[GENERAL] ?? []}
                            existing={saved?.attachments}
                            onChange={(list) => setFiles((prev) => ({ ...prev, [GENERAL]: list }))}
                            disabled={busy}
                          />
                        </div>

                        <div className="space-y-2">
                          {links.fields.map((row, index) => (
                            <div key={row.key} className="flex items-start gap-2">
                              <FormField
                                control={form.control}
                                name={`external_links.${index}.url`}
                                render={({ field }) => (
                                  <FormItem className="mb-0 min-w-0 flex-1">
                                    <FormControl><Input placeholder="https://" aria-label={t('linkUrl')} {...field} disabled={busy} /></FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                              <FormField
                                control={form.control}
                                name={`external_links.${index}.label`}
                                render={({ field }) => (
                                  <FormItem className="mb-0 w-40">
                                    <FormControl><Input placeholder={t('linkLabel')} aria-label={t('linkLabel')} {...field} disabled={busy} /></FormControl>
                                  </FormItem>
                                )}
                              />
                              <Button type="button" variant="ghost" size="icon" aria-label={t('linkRemove')} onClick={() => links.remove(index)} disabled={busy}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          ))}
                          <Button type="button" variant="ghost" size="sm" className="gap-1.5" onClick={() => links.append({ url: '', label: '', item_id: '' })} disabled={busy}>
                            <Link2 className="h-4 w-4" />
                            {t('linkAdd')}
                          </Button>
                        </div>

                        <FormField
                          control={form.control}
                          name="internal_notes"
                          render={({ field }) => (
                            <FormItem className="mb-0">
                              <FormLabel>{t('notes')}</FormLabel>
                              <FormControl><Textarea rows={2} {...field} disabled={busy} /></FormControl>
                              <FormDescription className="text-xs">{t('notesHint')}</FormDescription>
                            </FormItem>
                          )}
                        />
                      </section>
                    </div>
                  )}

                  {current === 'review' && (
                    <div data-help-id="lab-requests.step.review">
                    <LabRequestReviewStep
                      values={values}
                      catalog={catalog}
                      missing={missing}
                      sedeName={sedes.find((x) => String(x.id) === values.sede)?.name ?? ''}
                      agreementName={(catalog?.agreements.find((a) => String(a.id) === values.agreement_id) ?? (
                        saved?.agreement && String(saved.agreement.id) === values.agreement_id ? saved.agreement : null))?.name ?? null}
                      studyOrderNumber={values.study_order_id
                        ? orders.find((o) => o.id === values.study_order_id)?.order_number ?? (linkedOrder?.id === values.study_order_id ? linkedOrder.number : null) ?? knownOrder?.number ?? null
                        : null}
                      generalFileCount={(saved?.attachments.length ?? 0) + (files[GENERAL]?.length ?? 0)}
                      itemFileCount={(id) => (saved?.items.find((i) => i.id === id)?.attachments.length ?? 0) + (files[id]?.length ?? 0)}
                      onGo={goTo}
                    />
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-none flex-wrap items-center gap-2 border-t bg-card px-4 py-3">
              <Button type="button" variant="ghost" onClick={() => requestClose(false)} disabled={busy}>{t('cancel')}</Button>
              <div className="mr-auto min-w-0 flex-1 text-sm">
                {submitError && <p role="alert" className="text-destructive">{submitError}</p>}
                {progress && <p className="text-muted-foreground">{t('uploading', { current: progress.done + 1, total: progress.total })}</p>}
              </div>
              <Button type="button" variant="outline" className="gap-1.5" onClick={() => prevStep && goTo(prevStep)} disabled={!prevStep || busy}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">{tWizard('back')}</span>
              </Button>
              <Button
                type="submit"
                data-help-id="lab-requests.btn.save"
                variant={current === 'review' && !(canValidate && localMissing.length === 0) ? 'default' : 'outline'}
                loading={busy && !validating}
                disabled={busy || !catalog}
              >
                {t('save')}
              </Button>
              {current === 'review' ? (
                canValidate && (
                  <Button type="button" data-help-id="lab-requests.btn.save-validate" onClick={() => submit(true)} loading={busy && validating} disabled={busy || !catalog || localMissing.length > 0} title={localMissing.length > 0 ? t('missingHint') : undefined}>
                    {t('saveValidate')}
                  </Button>
                )
              ) : (
                <Button type="button" data-help-id="lab-requests.btn.next" className="gap-1.5" onClick={() => nextStep && goTo(nextStep)} disabled={!nextStep || busy}>
                  {tWizard('next')}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              )}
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
