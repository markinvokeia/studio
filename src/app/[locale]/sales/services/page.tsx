'use client';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataCard } from '@/components/ui/data-card';
import { DataTable } from '@/components/ui/data-table';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { FormattedNumberInput } from '@/components/ui/formatted-number-input';
import { Input } from '@/components/ui/input';
import { MiscCategorySelector } from '@/components/ui/misc-category-selector';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { TwoPanelLayout, useNarrowMode } from '@/components/layout/two-panel-layout';
import { useViewportNarrow } from '@/hooks/use-viewport-narrow';
import { SALES_PERMISSIONS } from '@/constants/permissions';
import { API_ROUTES } from '@/constants/routes';
import { useToast } from '@/hooks/use-toast';
import { usePermissions } from '@/hooks/usePermissions';
import { normalizeApiResponse } from '@/lib/api-utils';
import { MiscellaneousCategory, Service } from '@/lib/types';
import { formatServicePrice } from '@/lib/utils';
import { createDefaultPagination } from '@/lib/pagination';
import api from '@/services/api';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, Briefcase, PlusCircle, Trash2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import { ColumnFiltersState, PaginationState, RowSelectionState } from '@tanstack/react-table';
import { useFieldArray, useForm } from 'react-hook-form';
import * as z from 'zod';
import { ServicesColumnsWrapper } from './columns';
import { useDebounce } from '@/hooks/use-debounce';
import { ServiceImageUploader, uploadPendingServiceImage } from '@/components/services/service-image-uploader';
import { ServiceAestheticTab } from '@/components/services/service-aesthetic-config';
import { useAestheticErrorMessage } from '@/components/users/aesthetic-record/aesthetic-errors';
import { MeasurementUnitSelect } from '@/components/ui/measurement-unit-select';
import {
  fetchMeasurementUnits,
  fetchServiceAestheticConfigs,
  fetchServiceUnits,
  saveServiceAestheticConfig,
  saveServiceUnit,
  type ServiceAestheticConfigInput,
} from '@/services/aesthetic-record';
import type { LabCategory, MeasurementUnit } from '@/lib/types';
import { fetchLabCategories } from '@/services/lab-orders';
import { REQUEST_TIMEOUT_MS } from '@/services/api';

import { setServiceBookableOnline, setServiceIsLab } from '@/services/services';

import { useDeepLink } from '@/hooks/use-deep-link';
import { currencySchema } from '@/lib/currency';
import { CurrencySelect } from '@/components/ui/currency-select';
import { getClinicCurrency } from '@/stores/clinic-info-store';

console.log("Services Page Loaded. API_ROUTES.SERVICES:", API_ROUTES.SERVICES);

const serviceFormSchema = (t: (key: string) => string) => z.object({
  id: z.string().optional(),
  name: z.string().min(1, t('nameRequired')),
  category_id: z.string().min(1, t('categoryRequired')),
  category: z.string().optional(),
  price: z.coerce.number().min(0, t('priceNonNegative')),
  currency: currencySchema,
  duration_minutes: z.coerce.number().int().positive(t('durationInteger')),
  description: z.string().optional(),
  indications: z.string().optional(),
  color: z.string().optional(),
  is_active: z.boolean().default(true),
  bookable_online: z.boolean().default(false),
  // Trabajo de laboratorio (script 167): como bookable_online, tiene su propio endpoint.
  is_lab: z.boolean().default(false),
  // Categoría de laboratorio (script 170), opcional; se guarda con is_lab.
  lab_category_id: z.string().nullable().default(null),
  service_type: z.enum(['single', 'workflow']).default('single'),
  treatment_steps: z.array(z.object({
    position: z.number(),
    name: z.string().min(1),
    offset_days_from_prev: z.coerce.number().int().min(0),
    duration_minutes: z.coerce.number().int().positive(),
    notes: z.string().optional(),
  })).optional(),
  // Neither goes in the service upsert: each one is saved with its own call after it
  unit_id: z.string().nullable().default(null),
  is_aesthetic: z.boolean().default(false),
}).refine((v) => !v.is_aesthetic || !!v.unit_id, { path: ['unit_id'], message: t('unitRequiredForAesthetic') });

/** Aesthetic configuration a service starts with when it is marked as aesthetic; the rest is set in its tab */
const DEFAULT_AESTHETIC_CONFIG: Omit<ServiceAestheticConfigInput, 'unitId'> = {
  enabled: true,
  markingTool: 'point',
  defaultQuantity: null,
  maxPerSession: null,
  minIntervalDays: null,
  followUpDays: null,
  followUpLabel: '',
  aftercare: '',
};

/** Valor del Select para "sin categoría de laboratorio" (Radix no admite ''). */
const NO_LAB_CATEGORY = '__none__';

type ServiceFormValues = z.infer<ReturnType<typeof serviceFormSchema>>;

/**
 * Valores iniciales de un servicio nuevo.
 *
 * Es una función, no una constante: la moneda de la clínica se carga tras el
 * login, y una constante de módulo la congelaría en el valor por defecto que
 * hubiera en el momento de importar el fichero.
 */
const defaultServiceFormValues = (): ServiceFormValues => ({
  id: undefined,
  name: '',
  category_id: '',
  category: '',
  price: 0,
  currency: getClinicCurrency(),
  duration_minutes: 60,
  description: '',
  indications: '',
  color: '',
  is_active: true,
  // Desmarcado a propósito: el catálogo entero no es auto-agendable. La clínica
  // publica caso por caso lo que un paciente puede reservar sin intermediarios.
  bookable_online: false,
  is_lab: false,
  lab_category_id: null,
  service_type: 'single',
  treatment_steps: [],
  unit_id: null,
  is_aesthetic: false,
});

/** Filtro de estado del catálogo: 'all' no envía `is_active` al endpoint. */
type ServiceStatusFilter = 'all' | 'true' | 'false';

async function getServices(params: { page: number; limit: number; search: string; isActive: ServiceStatusFilter }): Promise<{ items: Service[]; total: number }> {
  try {
    const query: Record<string, string> = { is_sales: 'true', page: String(params.page), limit: String(params.limit) };
    if (params.search) query.search = params.search;
    // 'all' = sin filtro: el backend devuelve activos e inactivos
    if (params.isActive !== 'all') query.is_active = params.isActive;
    const data = await api.get(API_ROUTES.SERVICES, query);
    // Response: [{ items: [...], total: N, total_pages: N }]
    const normalized = normalizeApiResponse<any>(data);
    const total = normalized.total;
    const items = normalized.items.filter((apiService: any) => apiService.id != null).map((apiService: any) => ({
      id: apiService.id ? String(apiService.id) : `srv_${Math.random().toString(36).substr(2, 9)}`,
      name: apiService.name || 'No Name',
      category: apiService.category_name || apiService.category || 'No Category',
      category_id: apiService.category_id ? String(apiService.category_id) : undefined,
      price: apiService.price || 0,
      currency: apiService.currency || getClinicCurrency(),
      duration_minutes: apiService.duration_minutes || 0,
      description: apiService.description,
      indications: apiService.indications,
      color: apiService.color || null,
      is_active: apiService.is_active,
      bookable_online: apiService.bookable_online === true,
      is_lab: apiService.is_lab === true,
      lab_category_id: apiService.lab_category_id ? String(apiService.lab_category_id) : null,
      image_updated_at: apiService.image_updated_at || null,
      service_type: apiService.service_type || 'single',
      treatment_steps: apiService.treatment_steps || [],
    }));
    return { items, total };
  } catch (error) {
    console.error("Failed to fetch services:", error);
    return { items: [], total: 0 };
  }
}

async function getMiscellaneousCategories(): Promise<MiscellaneousCategory[]> {
  try {
    const data = await api.get(API_ROUTES.PURCHASES.MISC_CATEGORIES, { limit: '1000', type: 'income' });
    const normalized = normalizeApiResponse(data);
    return normalized.items.map((c: any) => ({ ...c, id: String(c.id), type: c.category_type || c.type }));
  } catch (error) {
    console.error("Failed to fetch miscellaneous categories:", error);
    return [];
  }
}

async function upsertService(serviceData: ServiceFormValues, categories: MiscellaneousCategory[]) {
  const category = categories.find(cat => cat.id === serviceData.category_id)?.name || '';
  // `bookable_online` se excluye a propósito: lo escribe su propio endpoint
  // (ver setServiceBookableOnline). Mandarlo acá además crearía dos escritores
  // de la misma columna, y este upsert no lo persiste.
  // unit_id e is_aesthetic tampoco: tienen sus propios endpoints (services/unit/save, aesthetic-config/save).
  // is_lab igual que bookable_online (setServiceIsLab).
  const { bookable_online: _bookableOnline, is_lab: _isLab, lab_category_id: _labCategoryId, unit_id: _unitId, is_aesthetic: _isAesthetic, ...payload } = serviceData;
  const responseData = await api.post(API_ROUTES.PURCHASES.SERVICES_UPSERT, { ...payload, category, is_sales: true });
  if (Array.isArray(responseData) && responseData.length > 0) {
    const firstItem = responseData[0];
    if (firstItem && (firstItem.code >= 400 || firstItem.error)) throw new Error(firstItem.message || firstItem.error || 'Failed to save service');
  }
  if (responseData && typeof responseData === 'object' && !Array.isArray(responseData)) {
    if (responseData.error || responseData.code >= 400) throw new Error(responseData.message || responseData.error || 'Failed to save service');
  }
  return responseData;
}

/**
 * Id del servicio recién creado, dentro de la respuesta del upsert.
 *
 * `/catalogoservicios/upsert` no tiene una forma de respuesta documentada y n8n
 * devuelve indistintamente `{...}`, `[{...}]` o `[{ json: {...} }]`, así que se
 * buscan los nombres plausibles en vez de asumir uno. `null` ⇒ no vino el id.
 */
function extractServiceId(response: unknown): string | null {
  const row: any = Array.isArray(response) ? (response[0]?.json ?? response[0]) : response;
  const id = row?.id ?? row?.service_id ?? row?.data?.id ?? row?.service?.id;
  return id != null && String(id).trim() ? String(id) : null;
}

async function deleteService(id: string) {
  const responseData = await api.delete(API_ROUTES.SERVICES_DELETE, { id, is_sales: true });
  if (Array.isArray(responseData) && responseData.length > 0) {
    const firstItem = responseData[0];
    if (firstItem && (firstItem.code >= 400 || firstItem.error)) throw new Error(firstItem.message || firstItem.error || 'Failed to delete service');
  }
  if (responseData && typeof responseData === 'object' && !Array.isArray(responseData)) {
    if (responseData.error || responseData.code >= 400) throw new Error(responseData.message || responseData.error || 'Failed to delete service');
  }
  return responseData;
}

function ServiceFormFields({ form, categories, onCategoryCreated, t, imageSlot, units, savedUnitId, aestheticSaved = false, labCategories = [] }: {
  form: any;
  /** Categorías de laboratorio (grupos de proveedores marcados como tales). */
  labCategories?: LabCategory[];
  categories: MiscellaneousCategory[];
  onCategoryCreated: (category: MiscellaneousCategory) => void;
  t: (key: string) => string;
  imageSlot?: React.ReactNode;
  units: MeasurementUnit[];
  /** Unit stored for the service (kept in the list even if it was deactivated) */
  savedUnitId?: string | null;
  /** The service is aesthetic in the database: turning it off removes its configuration on save */
  aestheticSaved?: boolean;
}) {
  const isAesthetic = form.watch('is_aesthetic');
  const isLab = form.watch('is_lab');
  const labCategoryId: string | null = form.watch('lab_category_id');
  // Una categoría guardada que ya no está activa se sigue mostrando para no perderla al guardar.
  const labCategoryOptions = labCategoryId && !labCategories.some((c) => c.id === labCategoryId)
    ? [...labCategories, { id: labCategoryId, name: t('createDialog.labCategory.inactive'), description: null, laboratories_count: 0 }]
    : labCategories;
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <FormField control={form.control} name="name" render={({ field }) => (
          <FormItem><FormLabel>{t('createDialog.name')}</FormLabel><FormControl><Input placeholder={t('createDialog.namePlaceholder')} {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="category_id" render={({ field }) => (
          <FormItem><FormLabel>{t('createDialog.category')}</FormLabel>
            <MiscCategorySelector
              categories={categories}
              categoryType="income"
              value={field.value || ''}
              onValueChange={(id) => field.onChange(id)}
              onCategoryCreated={onCategoryCreated}
              placeholder={t('createDialog.categoryPlaceholder')}
              triggerText={t('createDialog.categoryPlaceholder')}
            />
            <FormMessage /></FormItem>
        )} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FormField control={form.control} name="price" render={({ field: { onChange, value } }) => (
          <FormItem><FormLabel>{t('createDialog.price')}</FormLabel><FormControl><FormattedNumberInput value={value} onChange={onChange} placeholder="0.00" /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="currency" render={({ field }) => (
          <FormItem><FormLabel>{t('createDialog.currency')}</FormLabel>
            <FormControl><CurrencySelect value={field.value} onChange={(v) => { if (v) field.onChange(v); }} placeholder={t('createDialog.selectCurrency')} /></FormControl><FormMessage /></FormItem>
        )} />
      </div>
      {/* Unidad de medida del servicio: no es sólo de estética, la usan otros módulos */}
      <FormField control={form.control} name="unit_id" render={({ field }) => (
        <FormItem>
          <FormLabel>{t('unit.label')}</FormLabel>
          <FormControl>
            <MeasurementUnitSelect
              units={units}
              value={field.value}
              onChange={field.onChange}
              savedUnitId={savedUnitId}
              placeholder={t('unit.placeholder')}
              searchPlaceholder={t('unit.search')}
              emptyText={t('unit.empty')}
              clearLabel={isAesthetic ? undefined : t('unit.clear')}
            />
          </FormControl>
          <p className="text-xs text-muted-foreground">{t('unit.help')}</p>
          <FormMessage />
        </FormItem>
      )} />
      <FormField control={form.control} name="description" render={({ field }) => (
        <FormItem><FormLabel>{t('createDialog.descriptionLabel')}</FormLabel><FormControl><Textarea placeholder={t('createDialog.descriptionPlaceholder')} className="resize-none" rows={2} {...field} /></FormControl><FormMessage /></FormItem>
      )} />
      <FormField control={form.control} name="indications" render={({ field }) => (
        <FormItem><FormLabel>{t('createDialog.indicationsLabel')}</FormLabel><FormControl><Textarea placeholder={t('createDialog.indicationsPlaceholder')} className="resize-none" rows={2} {...field} /></FormControl><FormMessage /></FormItem>
      )} />
      <div className="grid grid-cols-2 gap-3">
        <FormField control={form.control} name="duration_minutes" render={({ field }) => (
          <FormItem><FormLabel>{t('createDialog.duration')}</FormLabel><FormControl><Input type="number" placeholder="60" {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="color" render={({ field }) => (
          <FormItem><FormLabel>{t('createDialog.colorLabel')}</FormLabel><FormControl><Input type="color" className="h-10 w-full cursor-pointer" {...field} /></FormControl><FormMessage /></FormItem>
        )} />
      </div>
      <FormField control={form.control} name="is_active" render={({ field }) => (
        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
          <div className="space-y-0.5"><FormLabel className="text-base">{t('createDialog.activeLabel')}</FormLabel></div>
          <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
        </FormItem>
      )} />
      {/* El paciente puede auto-agendar este servicio desde el portal. No todo
          el catálogo es ofrecible sin intermediarios: una cirugía existe como
          servicio pero nadie la reserva solo desde una landing. */}
      <FormField control={form.control} name="bookable_online" render={({ field }) => (
        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
          <div className="space-y-0.5">
            <FormLabel className="text-sm">{t('createDialog.bookableOnline.label')}</FormLabel>
            <p className="text-xs text-muted-foreground">{t('createDialog.bookableOnline.help')}</p>
          </div>
          <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
        </FormItem>
      )} />
      {/* La imagen sólo se ve en las tarjetas del portal, así que acompaña al
          flag que las habilita. */}
      {imageSlot}
      {/* Trabajo de laboratorio: aparece en el selector de servicios de las
          órdenes de laboratorio. */}
      <FormField control={form.control} name="is_lab" render={({ field }) => (
        <FormItem data-help-id="sales.services.field.is-lab" className="flex flex-row items-center justify-between rounded-lg border p-3">
          <div className="space-y-0.5">
            <FormLabel className="text-sm">{t('createDialog.isLab.label')}</FormLabel>
            <p className="text-xs text-muted-foreground">{t('createDialog.isLab.help')}</p>
          </div>
          <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
        </FormItem>
      )} />
      {/* Qué tipo de laboratorio hace este trabajo: filtra los laboratorios al elegir
          a dónde se envía la orden. Opcional. */}
      {isLab && (
        <FormField control={form.control} name="lab_category_id" render={({ field }) => (
          <FormItem>
            <FormLabel>{t('createDialog.labCategory.label')}</FormLabel>
            <Select value={field.value ?? NO_LAB_CATEGORY} onValueChange={(v) => field.onChange(v === NO_LAB_CATEGORY ? null : v)}>
              <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
              <SelectContent>
                <SelectItem value={NO_LAB_CATEGORY}>{t('createDialog.labCategory.none')}</SelectItem>
                {labCategoryOptions.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {labCategories.length > 0 ? t('createDialog.labCategory.help') : t('createDialog.labCategory.empty')}
            </p>
          </FormItem>
        )} />
      )}
      {/* Workflow service toggle */}
      <FormField control={form.control} name="service_type" render={({ field }) => (
        <FormItem className="flex items-center justify-between rounded-lg border p-3">
          <div className="space-y-0.5">
            <FormLabel className="text-sm">{t('serviceType.label')}</FormLabel>
            <p className="text-xs text-muted-foreground">{t('serviceType.description')}</p>
          </div>
          <FormControl>
            <Switch
              checked={field.value === 'workflow'}
              onCheckedChange={(v) => {
                field.onChange(v ? 'workflow' : 'single');
                if (!v) form.setValue('treatment_steps', []);
              }}
            />
          </FormControl>
        </FormItem>
      )} />
      {/* Servicio de estética: habilita su pestaña (cómo se marca en la ficha estética y su consentimiento) */}
      <FormField control={form.control} name="is_aesthetic" render={({ field }) => (
        <FormItem className="flex flex-col gap-2 rounded-lg border p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <FormLabel className="text-sm">{t('aesthetic.label')}</FormLabel>
              <p className="text-xs text-muted-foreground">{t('aesthetic.description')}</p>
            </div>
            <FormControl>
              <Switch checked={field.value} onCheckedChange={(v) => form.setValue('is_aesthetic', v, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })} />
            </FormControl>
          </div>
          {aestheticSaved && !field.value && (
            <p className="text-xs text-amber-700 dark:text-amber-400">{t('aesthetic.turningOff')}</p>
          )}
        </FormItem>
      )} />
    </>
  );
}

// ── Types for the steps tab ──────────────────────────────────────────────────

interface ServiceStep {
  id?: string | number;
  service_id?: string | number;
  position: number;
  step_name: string;
  offset_min_days: number;
  offset_max_days: number;
  is_lab_dependent: boolean;
  notes?: string;
}

const stepSchema = z.object({
  step_name: z.string().min(1),
  position: z.coerce.number().int().positive(),
  offset_min_days: z.coerce.number().int().min(0),
  offset_max_days: z.coerce.number().int().min(0),
  is_lab_dependent: z.boolean().default(false),
  notes: z.string().optional(),
});
type StepFormValues = z.infer<typeof stepSchema>;

// ── StepRow — inline edit row ────────────────────────────────────────────────

function StepRow({
  step, index, serviceId, onSaved, onDeleted, t,
}: {
  step: ServiceStep;
  index: number;
  serviceId: string;
  onSaved: () => void;
  onDeleted: (id: string | number) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
}) {
  const { toast } = useToast();
  const [editing, setEditing] = React.useState(!step.id);
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [nameError, setNameError] = React.useState('');

  const [draft, setDraft] = React.useState<StepFormValues>({
    step_name: step.step_name,
    position: step.position,
    offset_min_days: step.offset_min_days,
    offset_max_days: step.offset_max_days,
    is_lab_dependent: step.is_lab_dependent,
    notes: step.notes ?? '',
  });

  const handleSave = async () => {
    if (!draft.step_name.trim()) {
      setNameError(t('serviceType.stepNameRequired'));
      return;
    }
    setNameError('');
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        service_id: serviceId,
        position: draft.position,
        step_name: draft.step_name,
        offset_min_days: draft.offset_min_days,
        offset_max_days: draft.offset_max_days,
        is_lab_dependent: draft.is_lab_dependent,
        notes: draft.notes || '',
      };
      if (step.id) body.id = step.id;

      const res = await api.post(API_ROUTES.SERVICES_STEPS_UPSERT, body);
      const result = Array.isArray(res) ? res[0] : res;
      const code = result?.code ?? result?.status ?? 200;
      if (code >= 400 || result?.error) {
        throw new Error(result?.message || result?.error || t('serviceType.stepSaveError'));
      }
      toast({ title: t('serviceType.stepSaved') });
      onSaved();
      setEditing(false);
    } catch (err) {
      toast({ variant: 'destructive', title: t('toast.errorTitle'), description: err instanceof Error ? err.message : t('serviceType.stepSaveError') });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!step.id) { onDeleted(''); return; }
    setDeleting(true);
    try {
      const res = await api.delete(API_ROUTES.SERVICES_STEPS_DELETE, { id: step.id, service_id: serviceId });
      const result = Array.isArray(res) ? res[0] : res;
      const code = result?.code ?? result?.status ?? 200;
      if (code >= 400 || result?.error) {
        throw new Error(result?.message || result?.error || t('serviceType.stepDeleteError'));
      }
      toast({ title: t('serviceType.stepDeleted') });
      onDeleted(step.id);
    } catch (err) {
      toast({ variant: 'destructive', title: t('toast.errorTitle'), description: err instanceof Error ? err.message : t('serviceType.stepDeleteError') });
    } finally {
      setDeleting(false);
    }
  };

  // ── Card view (not editing) ──
  if (!editing) {
    const offsetRange = step.offset_min_days === step.offset_max_days
      ? (step.offset_min_days > 0 ? `+${step.offset_min_days}d` : null)
      : `+${step.offset_min_days}–${step.offset_max_days}d`;

    return (
      <div className="border rounded-md bg-background overflow-hidden">
        <div className="flex items-start gap-3 px-3 py-2.5">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium leading-snug">{step.step_name}</p>
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
              {offsetRange && (
                <span className="text-xs text-muted-foreground">{t('serviceType.offsetRange')}: {offsetRange}</span>
              )}
              {step.is_lab_dependent && (
                <span className="inline-flex items-center text-xs text-amber-600 dark:text-amber-400 font-medium">
                  {t('serviceType.labDependent')}
                </span>
              )}
              {step.notes && (
                <span className="text-xs text-muted-foreground italic truncate max-w-full">{step.notes}</span>
              )}
            </div>
          </div>
          <div className="flex gap-1 shrink-0">
            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground" onClick={() => setEditing(true)}>
              <span className="text-xs">✏️</span>
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={handleDelete} disabled={deleting}>
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ── Edit form ──
  return (
    <div className="border rounded-md p-3 space-y-3 bg-muted/20">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground">{t('serviceType.stepLabel')} {index + 1}</span>
        {step.id && (
          <Button type="button" variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-destructive" onClick={() => setEditing(false)}>
            <X className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {/* Name — required, full width */}
      <div className="space-y-1">
        <label className="text-xs font-medium">{t('serviceType.stepName')} <span className="text-destructive">*</span></label>
        <Input
          value={draft.step_name}
          onChange={e => { setDraft(d => ({ ...d, step_name: e.target.value })); setNameError(''); }}
          placeholder={t('serviceType.stepNamePlaceholder')}
          className={`h-8 text-sm ${nameError ? 'border-destructive' : ''}`}
        />
        {nameError && <p className="text-[11px] text-destructive">{nameError}</p>}
      </div>

      {/* Position + offset range — 3-col grid */}
      <div className="grid grid-cols-3 gap-2">
        <div className="space-y-1">
          <label className="text-xs font-medium">{t('serviceType.position')}</label>
          <Input type="number" min={1} value={draft.position}
            onChange={e => setDraft(d => ({ ...d, position: Number(e.target.value) }))}
            className="h-8 text-sm" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium">{t('serviceType.offsetMinDays')}</label>
          <Input type="number" min={0} value={draft.offset_min_days}
            onChange={e => setDraft(d => ({ ...d, offset_min_days: Number(e.target.value) }))}
            className="h-8 text-sm" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium">{t('serviceType.offsetMaxDays')}</label>
          <Input type="number" min={0} value={draft.offset_max_days}
            onChange={e => setDraft(d => ({ ...d, offset_max_days: Number(e.target.value) }))}
            className="h-8 text-sm" />
        </div>
      </div>

      {/* Notes */}
      <div className="space-y-1">
        <label className="text-xs font-medium">{t('serviceType.stepNotes')}</label>
        <Input value={draft.notes ?? ''}
          onChange={e => setDraft(d => ({ ...d, notes: e.target.value }))}
          placeholder={t('serviceType.stepNotesPlaceholder')}
          className="h-8 text-sm" />
      </div>

      {/* Lab dependent toggle */}
      <div className="flex items-center gap-2 pt-0.5">
        <Switch
          id={`lab-dep-${index}`}
          checked={draft.is_lab_dependent}
          onCheckedChange={v => setDraft(d => ({ ...d, is_lab_dependent: v }))}
          className="scale-90"
        />
        <label htmlFor={`lab-dep-${index}`} className="text-xs font-medium cursor-pointer">
          {t('serviceType.isLabDependent')}
        </label>
      </div>

      <div className="flex gap-2 pt-1">
        <Button type="button" size="sm" className="h-7 text-xs" onClick={handleSave} disabled={saving}>
          {saving ? t('serviceType.stepSaving') : t('serviceType.stepSaveBtn')}
        </Button>
        {step.id && (
          <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => setEditing(false)}>
            {t('serviceType.stepCancel')}
          </Button>
        )}
      </div>
    </div>
  );
}

// ── TreatmentStepsTab — standalone CRUD tab ──────────────────────────────────

function TreatmentStepsTab({ serviceId, t }: { serviceId: string; t: (key: string, values?: Record<string, string | number>) => string }) {
  const [steps, setSteps] = React.useState<ServiceStep[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState('');
  const { toast } = useToast();

  const load = React.useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api.get(API_ROUTES.SERVICES_STEPS, { service_id: serviceId });
      const normalized = normalizeApiResponse<any>(res);
      setSteps(
        normalized.items
          .filter((s: any) => s.id != null) // discard empty placeholder rows some backends return
          .map((s: any) => ({
            id: s.id,
            service_id: s.service_id,
            position: s.position ?? 1,
            step_name: s.step_name ?? '',
            offset_min_days: s.offset_min_days ?? 0,
            offset_max_days: s.offset_max_days ?? 0,
            is_lab_dependent: s.is_lab_dependent ?? false,
            notes: s.notes ?? '',
          }))
      );
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : t('serviceType.stepLoadError'));
    } finally {
      setLoading(false);
    }
  }, [serviceId, t]);

  React.useEffect(() => { load(); }, [load]);

  const addNew = () => {
    setSteps(prev => [...prev, {
      position: (prev.length > 0 ? Math.max(...prev.map(s => s.position)) : 0) + 1,
      step_name: '',
      offset_min_days: 0,
      offset_max_days: 0,
      is_lab_dependent: false,
      notes: '',
    }]);
  };

  // After save/delete always reload from API so cards reflect latest data
  const handleSaved = React.useCallback(() => { load(); }, [load]);
  const handleDeleted = React.useCallback((id: string | number) => {
    if (!id) {
      // unsaved new step — just remove from local list
      setSteps(prev => prev.filter(s => s.id));
    } else {
      load();
    }
  }, [load]);

  if (loading) {
    return <p className="text-xs text-muted-foreground text-center py-8">{t('serviceType.stepLoading')}</p>;
  }

  if (loadError) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>{t('toast.errorTitle')}</AlertTitle>
        <AlertDescription>{loadError}</AlertDescription>
      </Alert>
    );
  }

  const savedSteps = steps.filter(s => s.id).slice().sort((a, b) => a.position - b.position);
  const newSteps = steps.filter(s => !s.id);
  const orderedSteps = [...savedSteps, ...newSteps];

  return (
    <div className="space-y-0">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs text-muted-foreground">{t('serviceType.stepsTabDescription')}</p>
        <Button data-help-id="sales.services.btn.add-step" type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={addNew}>
          <PlusCircle className="h-3.5 w-3.5 mr-1" />
          {t('serviceType.addStep')}
        </Button>
      </div>

      {orderedSteps.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-6 border rounded-lg">{t('serviceType.noSteps')}</p>
      )}

      {/* Workflow list with connector lines */}
      <div className="relative">
        {orderedSteps.map((step, idx) => (
          <div key={step.id ?? `new-${idx}`} className="relative flex gap-3">
            {/* Timeline column */}
            <div className="flex flex-col items-center shrink-0 w-6">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-[11px] font-bold text-primary z-10 mt-3">
                {step.id ? step.position : '·'}
              </div>
              {idx < orderedSteps.length - 1 && (
                <div className="flex-1 w-px bg-border min-h-[0.75rem]" />
              )}
            </div>
            {/* Card */}
            <div className="flex-1 min-w-0 pb-2">
              <StepRow
                step={step}
                index={idx}
                serviceId={serviceId}
                onSaved={handleSaved}
                onDeleted={handleDeleted}
                t={t}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── TreatmentStepsFields — used inside create dialog (form-based) ─────────────

function TreatmentStepsFields({ form, t }: { form: any; t: (key: string, values?: Record<string, string | number>) => string }) {
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'treatment_steps' });
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">{t('serviceType.description')}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          onClick={() => append({ position: fields.length + 1, name: '', offset_days_from_prev: 0, duration_minutes: 30 })}
        >
          <PlusCircle className="h-3.5 w-3.5 mr-1" />
          {t('serviceType.addStep')}
        </Button>
      </div>
      {fields.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-6 border rounded-lg">{t('serviceType.noSteps')}</p>
      )}
      {fields.map((field, index) => (
        <div key={field.id} className="border rounded-md p-3 space-y-2 bg-muted/20">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">{t('serviceType.stepLabel')} {index + 1}</span>
            <Button type="button" variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-destructive" onClick={() => remove(index)}>
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">{t('serviceType.stepName')} <span className="text-destructive">*</span></label>
            <Input
              {...form.register(`treatment_steps.${index}.name`, { required: true })}
              placeholder={t('serviceType.stepNamePlaceholder')}
              className="h-8 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-medium">{t('serviceType.offsetDays')}</label>
              <Input type="number" min={0} {...form.register(`treatment_steps.${index}.offset_days_from_prev`)} className="h-8 text-sm" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">{t('serviceType.duration')}</label>
              <Input type="number" min={1} {...form.register(`treatment_steps.${index}.duration_minutes`)} className="h-8 text-sm" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">{t('serviceType.stepNotes')}</label>
            <Input {...form.register(`treatment_steps.${index}.notes`)} placeholder={t('serviceType.stepNotesPlaceholder')} className="h-8 text-sm" />
          </div>
        </div>
      ))}
    </div>
  );
}

// Inner component — reads NarrowModeContext
function ServicesTableWithCards({
  services, columns, selectedService, onRowSelect, onRefresh, isRefreshing, onCreate, rowSelection, setRowSelection,
  pagination, onPaginationChange, pageCount, rowCount, columnFilters, onColumnFiltersChange, statusFilter, onStatusFilterChange, t,
}: {
  services: Service[];
  columns: any[];
  selectedService: Service | null;
  onRowSelect: (rows: Service[]) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  onCreate?: () => void;
  rowSelection: RowSelectionState;
  setRowSelection: React.Dispatch<React.SetStateAction<RowSelectionState>>;
  pagination: PaginationState;
  onPaginationChange: React.Dispatch<React.SetStateAction<PaginationState>>;
  pageCount: number;
  rowCount: number;
  columnFilters: ColumnFiltersState;
  onColumnFiltersChange: React.Dispatch<React.SetStateAction<ColumnFiltersState>>;
  statusFilter: ServiceStatusFilter;
  onStatusFilterChange: (value: string) => void;
  t: (key: string) => string;
}) {
  const { isNarrow: panelNarrow } = useNarrowMode();
  const isViewportNarrow = useViewportNarrow();
  const isNarrow = !!selectedService || panelNarrow || isViewportNarrow;
  const tGeneral = useTranslations('General');
  return (
    <DataTable
      columns={columns}
      data={services}
      filterColumnId="name"
      filterPlaceholder={t('filterPlaceholder')}
      onCreate={onCreate}
      onRefresh={onRefresh}
      isRefreshing={isRefreshing}
      onRowSelectionChange={onRowSelect}
      enableSingleRowSelection={true}
      rowSelection={rowSelection}
      setRowSelection={setRowSelection}
      isNarrow={isNarrow}
      manualPagination={true}
      pagination={pagination}
      onPaginationChange={onPaginationChange}
      pageCount={pageCount}
      rowCount={rowCount}
      columnFilters={columnFilters}
      onColumnFiltersChange={onColumnFiltersChange}
      filterValue={statusFilter}
      onFilterChange={onStatusFilterChange}
      filterOptions={[
        { label: t('statusFilter.active'), value: 'true' },
        { label: t('statusFilter.inactive'), value: 'false' },
      ]}
      renderCard={(service: Service, _isSelected: boolean) => (
        <DataCard isSelected={_isSelected}
          title={service.name}
          subtitle={`${service.category} · ${formatServicePrice(service.price, service.currency, tGeneral('free'))}`}
          accentColor={service.color || undefined}
          showArrow
          onClick={() => onRowSelect([service])}
          badge={service.is_active
            ? undefined
            : <span className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-medium bg-muted text-muted-foreground">Inactivo</span>
          }
        />
      )}
    />
  );
}

export default function ServicesPage() {
  const t = useTranslations('ServicesPage');
  const tValidation = useTranslations('ServicesPage.validation');
  const tColumns = useTranslations('ServicesColumns');
  const { hasPermission } = usePermissions();
  const [services, setServices] = React.useState<Service[]>([]);
  const [totalCount, setTotalCount] = React.useState(0);
  const [pagination, setPagination] = React.useState<PaginationState>(createDefaultPagination);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [categories, setCategories] = React.useState<MiscellaneousCategory[]>([]);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = React.useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [deletingService, setDeletingService] = React.useState<Service | null>(null);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [detailError, setDetailError] = React.useState<string | null>(null);
  const [isSavingDetail, setIsSavingDetail] = React.useState(false);
  const [selectedService, setSelectedService] = React.useState<Service | null>(null);
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  /**
   * Imagen elegida en el diálogo de creación, en espera. No se puede subir
   * antes de guardar porque el endpoint necesita el id del servicio.
   */
  const [pendingImage, setPendingImage] = React.useState<File | null>(null);
  // Unidad de medida y servicios estéticos: no vienen en el listado de servicios, se leen aparte
  const [units, setUnits] = React.useState<MeasurementUnit[]>([]);
  const [serviceUnits, setServiceUnits] = React.useState<Map<string, string>>(() => new Map());
  const [aestheticIds, setAestheticIds] = React.useState<Set<string>>(() => new Set());
  const describeAestheticError = useAestheticErrorMessage();
  const [extrasLoaded, setExtrasLoaded] = React.useState(false);
  const [labCategories, setLabCategories] = React.useState<LabCategory[]>([]);

  const canCreate = hasPermission(SALES_PERMISSIONS.SERVICES_CREATE);
  const canUpdate = hasPermission(SALES_PERMISSIONS.SERVICES_UPDATE);
  const canDelete = hasPermission(SALES_PERMISSIONS.SERVICES_DELETE);

  const { toast } = useToast();

  const createForm = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema(tValidation)),
    defaultValues: defaultServiceFormValues(),
  });

  const detailForm = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema(tValidation)),
    defaultValues: defaultServiceFormValues(),
  });

  const [searchTerm, setSearchTerm] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<ServiceStatusFilter>('all');
  const debouncedSearch = useDebounce(searchTerm, 300);
  const pageCount = totalCount > 0 ? Math.ceil(totalCount / pagination.pageSize) : 1;

  React.useEffect(() => {
    const nameFilter = columnFilters.find(f => f.id === 'name');
    setSearchTerm((nameFilter?.value as string) ?? '');
  }, [columnFilters]);

  const loadServices = React.useCallback(async () => {
    setIsRefreshing(true);
    const result = await getServices({
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      search: debouncedSearch,
      isActive: statusFilter,
    });
    setServices(result.items);
    setTotalCount(result.total);
    setIsRefreshing(false);
  }, [pagination.pageIndex, pagination.pageSize, debouncedSearch, statusFilter]);

  React.useEffect(() => { loadServices(); }, [loadServices]);

  // Reset to page 0 when search filter changes
  const handleColumnFiltersChange: React.Dispatch<React.SetStateAction<ColumnFiltersState>> = React.useCallback((updater) => {
    setColumnFilters(updater);
    setPagination(p => ({ ...p, pageIndex: 0 }));
  }, []);

  // El listado es paginado en el servidor: al cambiar el estado hay que volver a la primera página
  const handleStatusFilterChange = React.useCallback((value: string) => {
    setStatusFilter((value as ServiceStatusFilter) || 'all');
    setPagination(p => ({ ...p, pageIndex: 0 }));
  }, []);

  // Load categories once on mount — they don't change so we never need to reload
  React.useEffect(() => {
    getMiscellaneousCategories().then(setCategories);
    // Sin el script 170 el endpoint no existe: el campo queda sin opciones.
    fetchLabCategories({ timeoutMs: REQUEST_TIMEOUT_MS.mutation }).then(setLabCategories).catch(() => setLabCategories([]));
  }, []);

  // Units of measure, the unit of each service and which services are aesthetic
  React.useEffect(() => {
    let active = true;
    Promise.allSettled([fetchMeasurementUnits(), fetchServiceUnits(), fetchServiceAestheticConfigs()]).then(([unitList, unitMap, configs]) => {
      if (!active) return;
      if (unitList.status === 'fulfilled') setUnits(unitList.value);
      if (unitMap.status === 'fulfilled') setServiceUnits(unitMap.value);
      if (configs.status === 'fulfilled') setAestheticIds(new Set(configs.value.map((c) => c.serviceId)));
      setExtrasLoaded(true);
    });
    return () => { active = false; };
  }, []);

  // Selected before those loaded (deep link): fill in the two fields once they arrive
  React.useEffect(() => {
    if (!extrasLoaded || !selectedService) return;
    if (!detailForm.getFieldState('unit_id').isDirty) detailForm.setValue('unit_id', serviceUnits.get(selectedService.id) ?? null);
    if (!detailForm.getFieldState('is_aesthetic').isDirty) detailForm.setValue('is_aesthetic', aestheticIds.has(selectedService.id));
  }, [extrasLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCategoryCreated = React.useCallback((category: MiscellaneousCategory) => {
    setCategories(prev => [...prev, category]);
  }, []);

  // Populate detail form when selection changes (categories already loaded from mount)
  React.useEffect(() => {
    if (!selectedService) return;
    // A new service opens on its details
    setActiveTab('details');
    // Prefer category_id from API; fall back to matching by name in case the API omits the id field
    const categoryId = selectedService.category_id
      || categories.find(c => c.name === selectedService.category)?.id
      || '';
    detailForm.reset({
      id: selectedService.id,
      name: selectedService.name,
      category_id: categoryId,
      price: selectedService.price,
      currency: selectedService.currency || getClinicCurrency(),
      duration_minutes: selectedService.duration_minutes,
      description: selectedService.description || '',
      indications: selectedService.indications || '',
      color: selectedService.color || '',
      is_active: selectedService.is_active ?? true,
      bookable_online: selectedService.bookable_online ?? false,
      is_lab: selectedService.is_lab ?? false,
      lab_category_id: selectedService.lab_category_id ?? null,
      service_type: selectedService.service_type || 'single',
      treatment_steps: selectedService.treatment_steps || [],
      unit_id: serviceUnits.get(selectedService.id) ?? null,
      is_aesthetic: aestheticIds.has(selectedService.id),
    });
    setDetailError(null);
  }, [selectedService, categories]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCreate = () => {
    if (!canCreate) return;
    createForm.reset(defaultServiceFormValues());
    setPendingImage(null);
    setCreateError(null);
    setIsCreateDialogOpen(true);
  };

  const handleDelete = (service: Service) => {
    setDeletingService(service);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!deletingService) return;
    try {
      await deleteService(deletingService.id);
      toast({ title: t('toast.deleteSuccessTitle'), description: t('toast.deleteSuccessDescription', { name: deletingService.name }) });
      setIsDeleteDialogOpen(false);
      setDeletingService(null);
      if (selectedService?.id === deletingService.id) { setSelectedService(null); setRowSelection({}); }
      loadServices();
    } catch (error) {
      toast({ variant: 'destructive', title: t('toast.errorTitle'), description: error instanceof Error ? error.message : t('toast.deleteErrorDescription') });
    }
  };

  /**
   * Unit of measure and aesthetic flag of a saved service, each through its own endpoint. Turning
   * aesthetic off goes first (a service can't lose its unit while it is aesthetic). Returns false
   * when something didn't stick, after telling the user.
   */
  async function saveServiceExtras(serviceId: string, values: ServiceFormValues, before: { unitId: string | null; isAesthetic: boolean }): Promise<boolean> {
    try {
      if (before.isAesthetic && !values.is_aesthetic) {
        await saveServiceAestheticConfig(serviceId, { ...DEFAULT_AESTHETIC_CONFIG, enabled: false });
      }
      if ((values.unit_id ?? null) !== before.unitId) {
        await saveServiceUnit(serviceId, values.unit_id ?? null);
      }
      if (!before.isAesthetic && values.is_aesthetic) {
        await saveServiceAestheticConfig(serviceId, { ...DEFAULT_AESTHETIC_CONFIG, unitId: values.unit_id ?? undefined });
      }
      setServiceUnits((prev) => {
        const next = new Map(prev);
        if (values.unit_id) next.set(serviceId, values.unit_id);
        else next.delete(serviceId);
        return next;
      });
      setAestheticIds((prev) => {
        const next = new Set(prev);
        if (values.is_aesthetic) next.add(serviceId);
        else next.delete(serviceId);
        return next;
      });
      return true;
    } catch (error) {
      toast({ variant: 'destructive', title: t('toast.extrasFailedTitle'), description: describeAestheticError(error) });
      return false;
    }
  }

  const onCreateSubmit = async (values: ServiceFormValues) => {
    setCreateError(null);
    try {
      const response = await upsertService(values, categories);
      toast({ title: t('toast.createSuccessTitle'), description: t('toast.successDescription', { name: values.name }) });

      // Todo lo que sigue necesita el id que devolvió el upsert, y tiene que
      // pasar ANTES de recargar el listado: si no, la recarga traería el estado
      // viejo de la base y la pantalla mostraría algo que ya no es cierto.
      const newId = extractServiceId(response);

      // El flag se escribe SIEMPRE al crear: el upsert no lo guarda, así que un
      // servicio creado con la opción activada la perdería en silencio.
      const flagApplied = newId ? await setServiceBookableOnline(newId, values.bookable_online) : false;
      // Sólo se avisa si el usuario la había activado. Con la opción apagada el
      // estado que queda en la base es el que pidió —es el default—, así que un
      // fallo ahí no cambia nada y el aviso sería ruido.
      if (!flagApplied && values.bookable_online) {
        toast({
          variant: 'destructive',
          title: t('toast.bookableOnlineFailedTitle'),
          description: t('toast.bookableOnlineFailedDescription'),
        });
      }

      // Trabajo de laboratorio: el default es false, así que solo se escribe si se marcó.
      if (values.is_lab && !(newId && await setServiceIsLab(newId, true, values.lab_category_id ?? null))) {
        toast({ variant: 'destructive', title: t('toast.isLabFailedTitle'), description: t('toast.isLabFailedDescription') });
      }

      // Unidad de medida y estética también esperan al id
      if (newId && (values.unit_id || values.is_aesthetic)) {
        await saveServiceExtras(newId, values, { unitId: null, isAesthetic: false });
      } else if (!newId && (values.unit_id || values.is_aesthetic)) {
        toast({ variant: 'destructive', title: t('toast.extrasFailedTitle'), description: t('toast.extrasPendingDescription') });
      }

      // La imagen también espera al id. Si el backend no lo devolvió se avisa
      // en vez de descartar el archivo en silencio — el servicio ya se creó.
      if (pendingImage) {
        const uploaded = newId ? await uploadPendingServiceImage(newId, pendingImage) : false;
        if (!uploaded) {
          toast({
            variant: 'destructive',
            title: t('toast.imagePendingTitle'),
            description: t('toast.imagePendingDescription'),
          });
        }
      }

      setPendingImage(null);
      setIsCreateDialogOpen(false);
      loadServices();
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : t('toast.genericError'));
    }
  };

  const onDetailSubmit = async (values: ServiceFormValues) => {
    setDetailError(null);
    setIsSavingDetail(true);
    try {
      await upsertService(values, categories);

      // El flag se manda SÓLO si el usuario lo tocó. `selectedService` tiene el
      // valor guardado, así que editar el precio sin mirar esta opción no
      // dispara ninguna escritura sobre ella. Va antes de refrescar para que la
      // recarga lea de la base el valor nuevo.
      const flagChanged = values.bookable_online !== (selectedService?.bookable_online ?? false);
      if (flagChanged && !(await setServiceBookableOnline(values.id ?? '', values.bookable_online))) {
        toast({
          variant: 'destructive',
          title: t('toast.bookableOnlineFailedTitle'),
          description: t('toast.bookableOnlineFailedDescription'),
        });
      }

      const labCategoryId = values.is_lab ? values.lab_category_id ?? null : null;
      const isLabChanged = values.is_lab !== (selectedService?.is_lab ?? false)
        || labCategoryId !== (selectedService?.lab_category_id ?? null);
      if (isLabChanged && !(await setServiceIsLab(values.id ?? '', values.is_lab, labCategoryId))) {
        toast({ variant: 'destructive', title: t('toast.isLabFailedTitle'), description: t('toast.isLabFailedDescription') });
      }

      if (values.id) {
        await saveServiceExtras(values.id, values, {
          unitId: serviceUnits.get(values.id) ?? null,
          isAesthetic: aestheticIds.has(values.id),
        });
      }

      toast({ title: t('toast.editSuccessTitle'), description: t('toast.successDescription', { name: values.name }) });
      const categoryName = categories.find(cat => cat.id === values.category_id)?.name || selectedService!.category;
      const updatedService: Service = {
        ...selectedService!,
        name: values.name,
        price: values.price,
        currency: values.currency,
        duration_minutes: values.duration_minutes,
        description: values.description,
        indications: values.indications,
        color: values.color || null,
        is_active: values.is_active,
        bookable_online: values.bookable_online,
        is_lab: values.is_lab,
        lab_category_id: values.is_lab ? values.lab_category_id ?? null : null,
        category_id: values.category_id,
        category: categoryName,
        service_type: values.service_type,
        treatment_steps: values.treatment_steps,
      };
      setServices(prev => prev.map(s => s.id === values.id ? updatedService : s));
      setSelectedService(updatedService);
    } catch (error) {
      setDetailError(error instanceof Error ? error.message : t('toast.genericError'));
    } finally {
      setIsSavingDetail(false);
    }
  };

  const handleRowSelect = (rows: Service[]) => {
    setSelectedService(rows.length > 0 ? rows[0] : null);
  };

  const handleCloseDetail = () => {
    setSelectedService(null);
    setRowSelection({});
  };

  const servicesColumns = ServicesColumnsWrapper({
    onDelete: canDelete ? handleDelete : undefined,
  });

  const [activeTab, setActiveTab] = React.useState('details');

  // When the workflow toggle is turned off in the detail form, switch back to the Details tab
  const watchedServiceType = detailForm.watch('service_type');
  React.useEffect(() => {
    if (watchedServiceType !== 'workflow') {
      setActiveTab((tab) => (tab === 'steps' ? 'details' : tab));
    }
  }, [watchedServiceType]);

  // Same for the aesthetic tab when the service stops being aesthetic
  const watchedAesthetic = detailForm.watch('is_aesthetic');
  React.useEffect(() => {
    if (!watchedAesthetic) setActiveTab((tab) => (tab === 'aesthetic' ? 'details' : tab));
  }, [watchedAesthetic]);

  useDeepLink<Service>({
    tabMap: { 'Detalles': 'details' },
    onFilter: (value) => {
      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
      setColumnFilters([{ id: 'name', value }]);
    },
    items: services,
    allItems: services,
    isLoading: isRefreshing,
    onAutoSelect: (svc) => handleRowSelect([svc]),
    setRowSelection,
    onTabChange: (id) => setActiveTab(id),
    actionMap: { 'Crear': () => setIsCreateDialogOpen(true) },
    filterDelay: 300,
  });

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <TwoPanelLayout
        isRightPanelOpen={!!selectedService}
        onBack={handleCloseDetail}
        leftPanel={
          <Card className="h-full flex flex-col border-0 lg:border shadow-none lg:shadow-sm">
            <CardHeader className="flex-none p-4">
              <div className="flex items-start gap-3">
                <div className="header-icon-circle mt-0.5"><Briefcase className="h-5 w-5" /></div>
                <div className="flex flex-col">
                  <CardTitle className="text-lg">{t('title')}</CardTitle>
                  <CardDescription className="text-xs">{t('description')}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col min-h-0 overflow-hidden p-4 bg-card">
              <ServicesTableWithCards
                services={services}
                columns={servicesColumns}
                selectedService={selectedService}
                onRowSelect={handleRowSelect}
                onRefresh={loadServices}
                isRefreshing={isRefreshing}
                onCreate={canCreate ? handleCreate : undefined}
                rowSelection={rowSelection}
                setRowSelection={setRowSelection}
                pagination={pagination}
                onPaginationChange={setPagination}
                pageCount={pageCount}
                rowCount={totalCount}
                columnFilters={columnFilters}
                onColumnFiltersChange={handleColumnFiltersChange}
                statusFilter={statusFilter}
                onStatusFilterChange={handleStatusFilterChange}
                t={t}
              />
            </CardContent>
          </Card>
        }
        rightPanel={
          selectedService && (
            <Card className="h-full flex flex-col border-0 lg:border shadow-none lg:shadow-sm">
              <CardHeader data-help-id="sales.services.section.detail" className="flex-none p-4 pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {selectedService.color
                      ? <div className="h-9 w-9 rounded-full border-2 border-white shadow flex-none" style={{ backgroundColor: selectedService.color }} />
                      : <div className="header-icon-circle flex-none"><Briefcase className="h-5 w-5" /></div>
                    }
                    <div className="min-w-0 flex-1">
                      <CardTitle className="text-lg truncate">{selectedService.name}</CardTitle>
                      <CardDescription className="text-xs">{selectedService.category}</CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 ml-2 flex-none">
                    {canDelete && (
                      <button data-help-id="sales.services.btn.delete" type="button" title={tColumns('delete')} onClick={() => handleDelete(selectedService)} className="flex items-center justify-center h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                    <button type="button" onClick={handleCloseDetail} aria-label={t('closeDetail')} title={t('closeDetail')} className="flex items-center justify-center h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1 overflow-auto p-4 pt-0">
                <Form {...detailForm} key={selectedService.id}>
                  <form onSubmit={detailForm.handleSubmit(onDetailSubmit)} className="h-full flex flex-col">
                    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full h-full flex flex-col">
                      <TabsList>
                        <TabsTrigger value="details">{t('tabs.details')}</TabsTrigger>
                        {detailForm.watch('service_type') === 'workflow' && (
                          <TabsTrigger value="steps">{t('tabs.steps')}</TabsTrigger>
                        )}
                        {watchedAesthetic && (
                          <TabsTrigger value="aesthetic">{t('tabs.aesthetic')}</TabsTrigger>
                        )}
                      </TabsList>
                      <div className="flex-1 overflow-auto mt-4">
                        <TabsContent value="details" className="m-0 space-y-3">
                          {detailError && (
                            <Alert variant="destructive">
                              <AlertTriangle className="h-4 w-4" />
                              <AlertTitle>{t('toast.errorTitle')}</AlertTitle>
                              <AlertDescription>{detailError}</AlertDescription>
                            </Alert>
                          )}
                          <ServiceFormFields
                            form={detailForm}
                            categories={categories}
                            onCategoryCreated={handleCategoryCreated}
                            t={t}
                            imageSlot={
                              <div className="rounded-lg border p-3">
                                <ServiceImageUploader serviceId={selectedService.id} canManage={canUpdate} />
                              </div>
                            }
                            units={units}
                            labCategories={labCategories}
                            savedUnitId={serviceUnits.get(selectedService.id) ?? null}
                            aestheticSaved={aestheticIds.has(selectedService.id)}
                          />
                          {canUpdate && (
                            <div className="flex gap-2 pt-2">
                              <Button type="submit" disabled={isSavingDetail}>
                                {isSavingDetail ? t('createDialog.editSave') + '...' : t('createDialog.editSave')}
                              </Button>
                            </div>
                          )}
                        </TabsContent>
                        <TabsContent value="steps" className="m-0 space-y-3">
                          <TreatmentStepsTab key={selectedService.id} serviceId={selectedService.id} t={t} />
                        </TabsContent>
                        {/* Se guarda con sus propias llamadas: el upsert del servicio no la lleva */}
                        <TabsContent value="aesthetic" className="m-0 space-y-3">
                          <ServiceAestheticTab
                            key={selectedService.id}
                            serviceId={selectedService.id}
                            serviceName={selectedService.name}
                            unitId={detailForm.watch('unit_id') ?? null}
                            units={units}
                            canManage={canUpdate}
                            onSaved={() => {
                              // Saving the tab makes it aesthetic (and stores the unit picked in Details)
                              const unitId = detailForm.getValues('unit_id');
                              setAestheticIds((prev) => new Set(prev).add(selectedService.id));
                              if (unitId) setServiceUnits((prev) => new Map(prev).set(selectedService.id, unitId));
                            }}
                          />
                        </TabsContent>
                      </div>
                    </Tabs>
                  </form>
                </Form>
              </CardContent>
            </Card>
          )
        }
      />

      {/* Create dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('createDialog.title')}</DialogTitle>
            <DialogDescription>{t('createDialog.description')}</DialogDescription>
          </DialogHeader>
          <Form {...createForm}>
            <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="flex flex-col flex-1 overflow-hidden">
              <DialogBody className="space-y-3 py-4 px-6">
                {createError && (
                  <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>{t('toast.errorTitle')}</AlertTitle>
                    <AlertDescription>{createError}</AlertDescription>
                  </Alert>
                )}
                <ServiceFormFields
                  form={createForm}
                  labCategories={labCategories}
                  categories={categories}
                  onCategoryCreated={handleCategoryCreated}
                  t={t}
                  imageSlot={
                    <div className="rounded-lg border p-3">
                      {/* Sin id todavía: el archivo queda en espera y se sube
                          en cuanto el upsert devuelve el servicio creado. */}
                      <ServiceImageUploader
                        serviceId={null}
                        canManage={canCreate}
                        onPendingFileChange={setPendingImage}
                      />
                    </div>
                  }
                  units={units}
                />
              </DialogBody>
              <DialogFooter>
                <Button type="submit">{t('createDialog.save')}</Button>
                <Button variant="outline" type="button" onClick={() => setIsCreateDialogOpen(false)}>{t('createDialog.cancel')}</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteDialog.title')}</AlertDialogTitle>
            <AlertDialogDescription>{t('deleteDialog.description', { name: deletingService?.name ?? '' })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction data-help-id="sales.services.btn.delete-confirm" onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90">{t('deleteDialog.confirm')}</AlertDialogAction>
            <AlertDialogCancel>{t('deleteDialog.cancel')}</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
