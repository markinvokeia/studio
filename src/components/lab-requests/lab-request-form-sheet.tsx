'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CircleCheck, ClipboardPlus, Link2, Plus, Trash2, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFieldArray, useForm } from 'react-hook-form';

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
import {
  emptyLabItem, LAB_SEDE, labRequestFormValues, labRequestPayload, labRequestSchema, type LabRequestFormValues,
} from './lab-request-schema';
import { LabDoctorSegment } from './lab-doctor-segment';
import { LabMissingList } from './lab-request-shared';

import { useAuth } from '@/context/AuthContext';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useInvalidSubmitToast } from '@/hooks/use-invalid-submit-toast';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage } from '@/lib/error-utils';
import { findLabProduct, isSpecEmpty, labFileKind, labSpecFields, newLabId } from '@/lib/lab-requests';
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
 * Alta y edición de una solicitud de pedido. Se guarda incompleta; a la derecha se ve qué falta
 * para validarla. Guardar son varios pasos (datos → archivos → validar) bajo un solo bloqueo: si
 * uno falla, lo anterior queda guardado y el formulario sigue abierto para reintentar el resto.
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
    void form.handleSubmit((data) => save.run(data, validate), onInvalid)();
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
            {/* relative: los controles ocultos (absolute) no deben agrandar el panel de afuera. */}
            <div className="relative min-h-0 flex-1 overflow-y-auto">
              <div className="mx-auto grid max-w-6xl gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
                <div className="min-w-0 space-y-6">
                  <Section title={t('sectionPeople')}>
                    <div className="grid gap-4 sm:grid-cols-2">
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
                  </Section>

                  <Section title={t('sectionItems')}>
                    {!catalog && !catalogError && <Skeleton className="h-40 w-full" />}
                    {catalog && (
                      <div className="space-y-3">
                        {items.fields.map((row, index) => {
                          const item = values.items[index];
                          if (!item) return null;
                          return (
                            <LabRequestItemEditor
                              key={row.key}
                              index={index}
                              item={item}
                              catalog={catalog}
                              agreementCode={agreementCode}
                              receivedAt={receivedAt}
                              files={files[item.id] ?? []}
                              existingFiles={saved?.items.find((i) => i.id === item.id)?.attachments ?? []}
                              onFilesChange={(list) => setFiles((prev) => ({ ...prev, [item.id]: list }))}
                              onDuplicate={() => items.insert(index + 1, { ...form.getValues(`items.${index}`), id: newLabId() })}
                              onRemove={() => {
                                items.remove(index);
                                setFiles(({ [item.id]: _removed, ...rest }) => rest);
                              }}
                              disabled={busy}
                            />
                          );
                        })}
                        <Button type="button" variant="outline" data-help-id="lab-requests.btn.add-item" className="w-full gap-1.5 border-dashed" onClick={() => items.append(emptyLabItem())} disabled={busy}>
                          <Plus className="h-4 w-4" />
                          {t('addItem')}
                        </Button>
                      </div>
                    )}
                  </Section>

                  <Section title={t('sectionOrder')}>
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
                  </Section>
                </div>

                {/* Qué falta: siempre a la vista en pantallas anchas. */}
                <aside data-help-id="lab-requests.section.missing" className="h-fit space-y-2 rounded-xl border border-border bg-muted/30 p-3 lg:sticky lg:top-5">
                  {missing.length === 0 ? (
                    <p className="flex items-center gap-2 text-sm font-medium"><CircleCheck className="h-4 w-4 text-green-600" />{t('complete')}</p>
                  ) : (
                    <>
                      <p className="flex items-center gap-2 text-sm font-medium"><TriangleAlert className="h-4 w-4 text-amber-600" />{t('missingTitle', { count: missing.length })}</p>
                      <LabMissingList missing={missing} />
                      <p className="text-xs text-muted-foreground">{t('missingHint')}</p>
                    </>
                  )}
                </aside>
              </div>
            </div>

            <div className="flex flex-none flex-wrap items-center justify-end gap-2 border-t bg-card px-4 py-3">
              {submitError && <p role="alert" className="mr-auto min-w-0 text-sm text-destructive">{submitError}</p>}
              {progress && <p className="mr-auto text-sm text-muted-foreground">{t('uploading', { current: progress.done + 1, total: progress.total })}</p>}
              <Button type="button" variant="outline" onClick={() => requestClose(false)} disabled={busy}>{t('cancel')}</Button>
              <Button type="submit" data-help-id="lab-requests.btn.save" variant={canValidate && missing.length === 0 ? 'outline' : 'default'} loading={busy && !validating} disabled={busy || !catalog}>
                {t('save')}
              </Button>
              {canValidate && (
                <Button type="button" data-help-id="lab-requests.btn.save-validate" onClick={() => submit(true)} loading={busy && validating} disabled={busy || !catalog || localMissing.length > 0} title={localMissing.length > 0 ? t('missingHint') : undefined}>
                  {t('saveValidate')}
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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}
