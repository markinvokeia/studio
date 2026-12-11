'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { isValidPhoneNumber } from 'libphonenumber-js';
import { AlertTriangle, Check, ChevronRight, ChevronsUpDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm, type UseFormReturn } from 'react-hook-form';
import * as z from 'zod';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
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
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { PhoneInput } from '@/components/ui/phone-input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SedeSelector } from '@/components/ui/sede-selector';
import { UniqueConflictDialog } from '@/components/patients/duplicate-contact-dialog';
import { getUniqueConflict } from '@/components/patients/patient-form-utils';

import { useAsyncAction } from '@/hooks/use-async-action';
import { useDataLoader } from '@/hooks/use-data-loader';
import { useInvalidSubmitToast } from '@/hooks/use-invalid-submit-toast';
import { useToast } from '@/hooks/use-toast';
import { DEFAULT_PHONE_COUNTRY } from '@/lib/countries';
import { getErrorMessage } from '@/lib/error-utils';
import { cn } from '@/lib/utils';
import api, { isTimeoutError, REQUEST_TIMEOUT_MS } from '@/services/api';
import { normalizeDoctorOptions, type DoctorOption } from '@/services/doctors';
import { extractCreatedUserId, sendFirstTimePasswordToken } from '@/services/users';
import { useLicenseStore } from '@/stores/license-store';

import { API_ROUTES } from '@/constants/routes';
import type { Calendar, UniqueConflict } from '@/lib/types';

/**
 * Alta de un doctor: la misma ventana en Configuración → Doctores y donde haga falta registrar uno
 * sin salir de lo que se está haciendo (p. ej. la orden de estudios).
 */

export const doctorFormSchema = (t: (key: string) => string) => z.object({
  id: z.string().optional(),
  name: z.string().min(1, { message: t('DoctorsPage.createDialog.validation.nameRequired') }),
  email: z.string().optional().refine(val => {
    if (!val || val.trim() === '') return true;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  }, { message: t('DoctorsPage.createDialog.validation.emailInvalid') }),
  phone: z.string().optional().refine(val => {
    if (!val || val.trim() === '') return true;
    return isValidPhoneNumber(val, DEFAULT_PHONE_COUNTRY);
  }, { message: t('DoctorsPage.createDialog.validation.phoneInvalid') }),
  identity_document: z.string()
    .regex(/^\d*$/, { message: t('DoctorsPage.createDialog.validation.identityInvalid') })
    .max(10, { message: t('DoctorsPage.createDialog.validation.identityMaxLength') })
    .optional()
    .or(z.literal('')),
  is_active: z.boolean().default(false),
  color: z.string().optional(),
  calendar_source_id: z.string().optional(),
  active_sede_id: z.string().optional(),
}).refine((data) => {
  const hasEmail = data.email && data.email.trim() !== '';
  const hasPhone = data.phone && data.phone.trim() !== '';
  return hasEmail || hasPhone;
}, {
  message: t('DoctorsPage.createDialog.validation.emailOrPhoneRequired'),
  path: ['email'],
});

export type DoctorFormValues = z.infer<ReturnType<typeof doctorFormSchema>>;

export const EMPTY_DOCTOR_FORM: DoctorFormValues = {
  name: '',
  email: '',
  phone: '',
  identity_document: '',
  is_active: true,
  color: '',
  calendar_source_id: '',
  active_sede_id: '',
};

export async function getActiveCalendars(signal?: AbortSignal): Promise<Calendar[]> {
  const data = await api.get(API_ROUTES.CALENDARS, undefined, undefined, { signal });
  const raw = Array.isArray(data) ? data : (data?.calendars || data?.data || []);
  return raw.filter((c: any) => c.is_active !== false).map((c: any) => ({
    id: String(c.id),
    name: c.name || '',
    google_calendar_id: c.google_calendar_id,
    is_active: c.is_active !== undefined ? c.is_active : true,
    color: c.color,
  }));
}

export async function upsertDoctor(userData: DoctorFormValues) {
  const { active_sede_id, ...rest } = userData;
  const responseData = await api.post(API_ROUTES.USERS_UPSERT, {
    ...rest,
    filter_type: 'DOCTOR',
    is_sales: true,
    // Va en el propio upsert y no por `/users/active-sede`: ese endpoint es self-only
    // (responde/actualiza la sede del usuario del JWT), así que mandarle un user_id ajeno
    // terminaba cambiándole la sede activa al admin que estaba editando.
    active_sede_id: active_sede_id ? Number(active_sede_id) : null,
  }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });

  if (responseData?.error && (responseData.error.error || responseData.code > 200)) {
    const error = new Error('API Error') as any;
    error.status = responseData.code || 500;
    error.data = responseData;
    throw error;
  }

  return responseData;
}

/**
 * Lleva un error del upsert al formulario: errores por campo si el backend los nombra, el modal de
 * dato repetido o un mensaje general. Devuelve true si fue un timeout (el doctor puede haberse guardado).
 */
export function reportDoctorUpsertError(
  error: any,
  targetForm: UseFormReturn<DoctorFormValues>,
  setError: (message: string | null) => void,
  setUniqueConflict: (conflict: UniqueConflict) => void,
  t: (key: string) => string,
): boolean {
  if (isTimeoutError(error)) {
    setError(t('Common.timeoutError'));
    return true;
  }
  const errorData = error.data?.error || (Array.isArray(error.data) && error.data[0]?.error);
  const conflict = getUniqueConflict(errorData);
  if (conflict) {
    setUniqueConflict(conflict);
  } else if ((error.status === 400 || error.status === 409) && errorData?.errors) {
    const errors = Array.isArray(errorData.errors) ? errorData.errors : [];
    if (errors.length > 0) {
      errors.forEach((err: { field: any; message: string }) => {
        if (err.field) {
          targetForm.setError(err.field as keyof DoctorFormValues, { type: 'manual', message: err.message });
        }
      });
    } else {
      setError(errorData?.message || t('DoctorsPage.createDialog.validation.genericError'));
    }
  } else if (error.status >= 500) {
    setError(t('DoctorsPage.createDialog.validation.serverError'));
  } else {
    const errorMessage = typeof error.data === 'string' ? error.data : errorData?.message || getErrorMessage(error) || t('DoctorsPage.createDialog.validation.genericError');
    setError(errorMessage);
  }
  return false;
}

/** Doctores activos: lo que cuenta la licencia (igual que la lista de Doctores con "solo activos"). */
async function countActiveDoctors(): Promise<number> {
  const data: any = await api.get(API_ROUTES.USERS, { page: '1', limit: '1', search: '', filter_type: 'DOCTOR', only_active: 'true' });
  const first = Array.isArray(data) ? data[0] : data;
  const body = first?.json && typeof first.json === 'object' ? first.json : first;
  const total = Number(body?.total);
  return Number.isFinite(total) ? total : (Array.isArray(body?.data) ? body.data.length : 0);
}

/** Si el upsert no devolvió el id, se busca el doctor recién creado por su nombre exacto. */
async function findDoctorByName(name: string): Promise<DoctorOption | null> {
  try {
    const doctors = normalizeDoctorOptions(await api.get(API_ROUTES.USERS_DOCTORS, { search: name }));
    const target = name.trim().toLowerCase();
    const matches = doctors.filter((d) => d.name.trim().toLowerCase() === target);
    return matches.length === 1 ? matches[0] : null;
  } catch {
    return null;
  }
}

/** Calendario por defecto: se carga recién al abrir la ventana. */
function CalendarField({ form }: { form: UseFormReturn<DoctorFormValues> }) {
  const t = useTranslations();
  const [open, setOpen] = React.useState(false);
  const { data: calendars, error } = useDataLoader(getActiveCalendars, [] as Calendar[]);
  // Una carga fallida no tiene que parecer "no hay calendarios".
  const emptyLabel = error ? t('Common.loadError') : t('General.noResults');

  return (
    <FormField
      control={form.control}
      name="calendar_source_id"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t('DoctorsPage.createDialog.defaultCalendar')}</FormLabel>
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <FormControl>
                <Button variant="outline" role="combobox" className={cn('w-full justify-between font-normal', !field.value && 'text-muted-foreground')}>
                  {field.value ? (calendars.find(c => c.id === field.value)?.name ?? t('DoctorsPage.createDialog.selectCalendar')) : t('DoctorsPage.createDialog.selectCalendar')}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </FormControl>
            </PopoverTrigger>
            <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
              <Command>
                <CommandInput placeholder={t('DoctorsPage.createDialog.searchCalendarPlaceholder')} />
                <CommandList>
                  <CommandEmpty>{emptyLabel}</CommandEmpty>
                  <CommandGroup>
                    <CommandItem value="" onSelect={() => { field.onChange(''); setOpen(false); }}>
                      <Check className={cn('mr-2 h-4 w-4', !field.value ? 'opacity-100' : 'opacity-0')} />
                      {t('DoctorsPage.createDialog.noCalendar')}
                    </CommandItem>
                    {calendars.map(cal => (
                      <CommandItem key={cal.id} value={cal.name} onSelect={() => { field.onChange(cal.id); setOpen(false); }}>
                        <Check className={cn('mr-2 h-4 w-4', field.value === cal.id ? 'opacity-100' : 'opacity-0')} />
                        {cal.name}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export interface DoctorCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Datos con los que arranca el formulario (p. ej. el nombre leído de una orden). */
  initialValues?: Partial<DoctorFormValues>;
  /**
   * El doctor quedó creado. `doctor` es null si no se pudo saber su id (el host refresca su lista).
   * Puede ser async: la ventana se cierra cuando termina.
   */
  onCreated?: (doctor: DoctorOption | null) => void | Promise<void>;
  /** Controla el límite de doctores de la licencia al guardar (el host no conoce cuántos hay). */
  checkLicense?: boolean;
  /** El guardado tardó demasiado: el doctor puede existir igual, el host puede refrescar. */
  onTimeout?: () => void;
  /** Sin el campo Sede por defecto (p. ej. al registrar el doctor derivante desde la orden). */
  hideSede?: boolean;
}

/** Columnas de la tarjeta: se acomodan al ancho de la tarjeta, no al de la pantalla. */
const CARD_GRID = 'grid gap-x-4 grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))]';

interface DoctorFormState {
  isDirty: boolean;
  isPending: boolean;
}

export interface DoctorCreateFormProps extends Pick<DoctorCreateDialogProps, 'initialValues' | 'onCreated' | 'checkLicense' | 'onTimeout' | 'hideSede'> {
  /** `dialog`: adentro de un diálogo. `card`: suelto en una pantalla, con lo esencial y el resto en "Más datos". */
  variant?: 'dialog' | 'card';
  /** El doctor quedó creado y `onCreated` terminó: cerrar. */
  onClose: () => void;
  /** Botón Cancelar de la tarjeta (en un diálogo cancela el diálogo). */
  onCancel?: () => void;
  submitLabel?: string;
  /** Algo junto a la etiqueta del nombre (p. ej. la marca de lo leído en la orden). */
  nameMark?: React.ReactNode;
  /** Cambios sin guardar y guardado en curso. Tiene que ser estable. */
  onStateChange?: (state: DoctorFormState) => void;
}

/** El formulario de alta, para mostrarlo en un diálogo o dentro de otra pantalla. */
export function DoctorCreateForm({
  initialValues, onCreated, checkLicense = false, onTimeout, hideSede = false,
  variant = 'dialog', onClose, onCancel, submitLabel, nameMark, onStateChange,
}: DoctorCreateFormProps) {
  const t = useTranslations();
  const { toast } = useToast();
  const onInvalidSubmit = useInvalidSubmitToast();
  const [submissionError, setSubmissionError] = React.useState<string | null>(null);
  const [uniqueConflict, setUniqueConflict] = React.useState<UniqueConflict | null>(null);

  const form = useForm<DoctorFormValues>({
    resolver: zodResolver(doctorFormSchema(t)),
    // Solo al abrir: si el host cambia los datos después, no pisa lo que se está escribiendo.
    defaultValues: { ...EMPTY_DOCTOR_FORM, ...initialValues },
  });

  const create = useAsyncAction(
    async (data: DoctorFormValues) => {
      setSubmissionError(null);
      form.clearErrors();
      if (checkLicense) {
        const { canAddUserByRole, license } = useLicenseStore.getState();
        if (!canAddUserByRole('doctor', await countActiveDoctors())) {
          const error = new Error(t('License.enforcement.doctorLimitReached', { max: license?.maxDoctors ?? 0 })) as Error & { licenseLimit?: boolean };
          error.licenseLimit = true;
          throw error;
        }
      }
      const response = await upsertDoctor(data);
      const newUserId = extractCreatedUserId(response);
      let passwordEmailSent = true;
      if (newUserId) {
        try {
          await sendFirstTimePasswordToken(newUserId, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
        } catch {
          passwordEmailSent = false;
        }
      }
      const doctor: DoctorOption | null = newUserId
        ? { id: newUserId, name: data.name.trim() }
        : await findDoctorByName(data.name);
      return { passwordEmailSent, doctor };
    },
    {
      onSuccess: async ({ passwordEmailSent, doctor }) => {
        toast({
          title: t('DoctorsPage.createDialog.createSuccessTitle'),
          description: t('DoctorsPage.createDialog.createSuccessDescription'),
        });
        if (!passwordEmailSent) {
          // El doctor existe: se dice qué no pasó en vez de un error genérico que invita a reintentar.
          toast({ variant: 'destructive', title: t('Common.errorTitle'), description: t('SystemUsersPage.initialPasswordPartialError') });
        }
        await onCreated?.(doctor);
        onClose();
      },
      onError: (error: any) => {
        if (error?.licenseLimit) {
          setSubmissionError(error.message);
          return;
        }
        if (reportDoctorUpsertError(error, form, setSubmissionError, setUniqueConflict, t)) onTimeout?.();
      },
      showErrorToast: false,
    }
  );

  const isPending = create.isPending;
  const isDirty = form.formState.isDirty && !isPending;
  React.useEffect(() => {
    onStateChange?.({ isDirty, isPending });
  }, [onStateChange, isDirty, isPending]);
  React.useEffect(() => () => onStateChange?.({ isDirty: false, isPending: false }), [onStateChange]);

  const isCard = variant === 'card';
  const [showMore, setShowMore] = React.useState(false);
  const showExtra = !isCard || showMore;

  return (
    <>
      <UniqueConflictDialog conflict={uniqueConflict} onClose={() => setUniqueConflict(null)} />
      <Form {...form}>
        <form
          onSubmit={(e) => {
            // Puede abrirse desde otro formulario (la orden): el submit no tiene que subir hasta él.
            e.stopPropagation();
            void form.handleSubmit(create.run, (errors) => {
              // Un error en un campo de "Más datos" tiene que verse.
              if (errors.color || errors.calendar_source_id || errors.active_sede_id) setShowMore(true);
              onInvalidSubmit(errors);
            })(e);
          }}
          className={isCard ? undefined : 'flex flex-col flex-1 overflow-hidden'}
        >
          <DialogBody className={isCard ? 'max-h-none space-y-4 overflow-visible p-4' : 'space-y-4 px-6 py-4'}>
            {submissionError && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>{t('DoctorsPage.createDialog.validation.errorTitle')}</AlertTitle>
                <AlertDescription>{submissionError}</AlertDescription>
              </Alert>
            )}
            {/* Native fieldset disables every control while the request is in flight */}
            <fieldset disabled={create.isPending} className={cn('min-w-0', isCard ? cn(CARD_GRID, 'items-start') : 'space-y-4')}>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className={isCard ? 'col-span-full' : undefined}>
                    <FormLabel className="inline-flex items-center gap-1.5">{t('DoctorsPage.createDialog.name')}{nameMark}</FormLabel>
                    <FormControl>
                      <Input placeholder={t('DoctorsPage.createDialog.namePlaceholder')} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('DoctorsPage.createDialog.email')}</FormLabel>
                    <FormControl>
                      <Input type="email" placeholder={t('DoctorsPage.createDialog.emailPlaceholder')} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('DoctorsPage.createDialog.phone')}</FormLabel>
                    <FormControl>
                      <PhoneInput {...field} defaultCountry="UY" onChange={field.onChange} value={field.value} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="identity_document"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('DoctorsPage.createDialog.identity_document')}</FormLabel>
                    <FormControl>
                      <Input placeholder={t('DoctorsPage.createDialog.identity_document_placeholder')} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {isCard && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="col-span-full -ml-2 h-8 w-fit px-2 text-xs text-muted-foreground hover:bg-transparent hover:text-foreground"
                  aria-expanded={showMore}
                  onClick={() => setShowMore((v) => !v)}
                >
                  <ChevronRight className={cn('mr-1 h-3.5 w-3.5 transition-transform', showMore && 'rotate-90')} aria-hidden="true" />
                  {t('Common.moreDetails')}
                </Button>
              )}
              {showExtra && (
                <>
                  <FormField
                    control={form.control}
                    name="color"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('DoctorsPage.createDialog.color')}</FormLabel>
                        <FormControl>
                          <div className="flex items-center gap-2">
                            <Input type="color" className="p-1 h-10 w-14" {...field} />
                            <Input placeholder="#FFFFFF" {...field} />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <CalendarField form={form} />
                  {!hideSede && (
                  <FormField
                    control={form.control}
                    name="active_sede_id"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('DoctorsPage.createDialog.defaultSede')}</FormLabel>
                        <FormControl>
                          <SedeSelector
                            value={field.value}
                            onValueChange={field.onChange}
                            placeholder={t('DoctorsPage.createDialog.defaultSedePlaceholder')}
                            triggerText={t('DoctorsPage.createDialog.defaultSedePlaceholder')}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  )}
                  <FormField
                    control={form.control}
                    name="is_active"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                        <FormControl>
                          <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                        <FormLabel>{t('DoctorsPage.createDialog.isActive')}</FormLabel>
                      </FormItem>
                    )}
                  />
                </>
              )}
            </fieldset>
          </DialogBody>
          {isCard ? (
            <div className="flex justify-end gap-2 px-4 pb-4">
              <Button type="button" variant="ghost" size="sm" disabled={isPending} onClick={onCancel}>
                {t('DoctorsPage.createDialog.cancel')}
              </Button>
              <Button type="submit" size="sm" loading={isPending}>{submitLabel ?? t('DoctorsPage.createDialog.save')}</Button>
            </div>
          ) : (
            <DialogFooter>
              <Button type="submit" loading={create.isPending}>{t('DoctorsPage.createDialog.save')}</Button>
              <DialogCancelButton disabled={create.isPending}>{t('DoctorsPage.createDialog.cancel')}</DialogCancelButton>
            </DialogFooter>
          )}
        </form>
      </Form>
    </>
  );
}

export function DoctorCreateDialog({ open, onOpenChange, ...formProps }: DoctorCreateDialogProps) {
  const t = useTranslations();
  const [state, setState] = React.useState<DoctorFormState>({ isDirty: false, isPending: false });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && state.isPending) return;
        onOpenChange(next);
      }}
    >
      <DialogContent confirmOnClose isDirty={state.isDirty}>
        <DialogHeader>
          <DialogTitle>{t('DoctorsPage.createDialog.createTitle')}</DialogTitle>
          <DialogDescription>{t('DoctorsPage.createDialog.createDescription')}</DialogDescription>
        </DialogHeader>
        {/* Se monta en cada apertura: siempre arranca limpio. */}
        <DoctorCreateForm {...formProps} onClose={() => onOpenChange(false)} onStateChange={setState} />
      </DialogContent>
    </Dialog>
  );
}

export default DoctorCreateDialog;
