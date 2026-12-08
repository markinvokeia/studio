'use client';

import * as React from 'react';
import { format } from 'date-fns';
import { AlertTriangle, Building2, CalendarDays, CalendarX2, Check, ChevronsUpDown, ClipboardList, Clock, HardHat, FileText, Loader2, Palette, Pencil, Plus, StickyNote, Stethoscope, UserCog, UserRound, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { InlineEntityPicker } from '@/components/appointments/InlineEntityPicker';
import { InlineServicePicker } from '@/components/calendar/inline-service-picker';
import { TechnicianPicker } from '@/components/appointments/technician-picker';
import { StudyOrderPicker } from '@/components/study-orders/study-order-picker';
import { UserSelector } from '@/components/ui/user-selector';
import type { SlotAvailabilityStatus } from '@/hooks/use-slot-availability';
import type { Calendar as CalendarType, Service, User } from '@/lib/types';
import { fetchServicesByIds } from '@/services/services';
import { useStudyOrderScheduling } from '@/stores/study-order-scheduling-store';

interface InlineColorOption {
  id: string;
  hex: string;
  label?: string;
}

interface InlineAppointmentDraftProps {
  variant?: 'default' | 'custom';
  date: Date;
  endTime: string;
  durationMin: number;
  onDurationChange: (min: number) => void;
  onDateChange?: (date: Date) => void;
  /** Refine the start time (HH:mm). When provided, the start becomes editable. */
  onStartTimeChange?: (hours: number, minutes: number) => void;
  color?: string;
  colorOptions?: InlineColorOption[];
  onColorChange?: (color: string) => void;
  calendar: CalendarType | null;
  onCalendarChange: (c: CalendarType | null) => void;
  calendarOptions: CalendarType[];
  doctor: User | null;
  onDoctorChange: (d: User | null) => void;
  doctorOptions: User[];
  patient: User | null;
  onPatientChange: (user: User | null) => void;
  services: Service[];
  onServicesChange: (services: Service[]) => void;
  /** Id de la cita que se está editando, si es edición. Lo usa el selector de
   *  orden para mostrar a cuál está atada: ese dato no viene con la cita. */
  appointmentId?: string | null;
  /** Técnico que ejecuta. Lo guarda el padre en un paso aparte, tras el upsert. */
  technicianId?: string | null;
  onTechnicianChange?: (technicianId: string | null) => void;
  notes: string;
  onNotesChange: (notes: string) => void;
  /** Cita importada de Google Calendar. Muestra el campo de resumen (el título del
   *  evento, que para estas citas es el único dato real) y permite guardar sin
   *  paciente asignado, porque llegan sin uno. */
  importedFromGoogle?: boolean;
  /** Resumen/título del evento. Solo se usa cuando `importedFromGoogle`. */
  summary?: string;
  onSummaryChange?: (summary: string) => void;
  /** "Sin turno (atendido en el momento)". La casilla solo se muestra cuando el host
   *  pasa `onWalkInChange` (no aplica al reagendar ni a las citas importadas). */
  walkIn?: boolean;
  onWalkInChange?: (walkIn: boolean) => void;
  overlapWarning?: boolean;
  /** Resultado de la verificación de disponibilidad en el backend (consultorio y doctor). */
  availabilityStatus?: SlotAvailabilityStatus;
  patientDebt?: { currency: string; amount: number }[];
  /** Number of cancelled appointments the patient has (shown next to the debt). */
  cancelledCount?: number;
  onViewStatement?: () => void;
  isSaving?: boolean;
  onSave: () => void;
  onCancel: () => void;
  /** Accent color shown on the card (derived from service > doctor > calendar). */
  accentColor?: string;
  onCreatePatient?: () => void;
  /** When provided, "create patient" (the + button and the picker's create
   *  entry) opens the host's patient form dialog instead of the inline
   *  mini-form. Receives the typed search query as name prefill. */
  onRequestCreatePatient?: (name: string) => void;
  onEditPatient?: () => void;
  canCreatePatient?: boolean;
  canEditPatient?: boolean;
  /** Overrides the card title (e.g. "Edit appointment"). Defaults to "New appointment". */
  title?: string;
  /** Overrides the save button label (e.g. "Update"). Defaults to "Save". */
  saveLabel?: string;
}

/**
 * A field row: leading icon + content. `helpId` uses the same ids as
 * AppointmentFormDialog so the assistant's guide works in both modes.
 */
function Field({ icon: Icon, children, helpId }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode; helpId?: string }) {
  return (
    <div className="flex items-center gap-1.5" data-help-id={helpId}>
      <Icon className="h-3.5 w-3.5 shrink-0 text-primary/70" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function CustomField({ label, children, helpId }: { label: string; children: React.ReactNode; helpId?: string }) {
  return (
    <div className="grid grid-cols-[4.25rem_minmax(0,1fr)] items-center gap-2" data-help-id={helpId}>
      <span className="text-[11px] font-semibold text-muted-foreground">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Inline searchable picker (doctor/room) shown as a badge + popover. */
function PickerField({
  icon, valueLabel, valueColor, placeholder, options, selectedId, onSelect, searchPlaceholder, emptyText, disabled, helpId, invalid,
}: {
  helpId?: string;
  icon: React.ComponentType<{ className?: string }>;
  valueLabel?: string;
  valueColor?: string;
  placeholder: string;
  options: { id: string; name: string; color?: string }[];
  selectedId?: string;
  onSelect: (id: string) => void;
  searchPlaceholder: string;
  emptyText: string;
  /** Campo fijado: se ve el valor pero no se puede cambiar. */
  disabled?: boolean;
  /** Falta y es obligatorio: se pinta en rojo, como el paciente. */
  invalid?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Field icon={icon} helpId={helpId}>
      <Popover open={disabled ? false : open} onOpenChange={disabled ? undefined : setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            disabled={disabled}
            aria-invalid={invalid || undefined}
            className={cn(
              'h-7 w-full justify-between px-2 text-xs font-normal disabled:opacity-100',
              invalid && 'border-destructive text-destructive',
            )}
          >
            {valueLabel ? (
              <Badge variant="secondary" className="gap-1 px-1.5 py-0 text-[10px] font-normal">
                {valueColor && <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: valueColor }} />}
                <span className="truncate">{valueLabel}</span>
              </Badge>
            ) : (
              <span className="truncate text-muted-foreground">{placeholder}</span>
            )}
            {!disabled && <ChevronsUpDown className="ml-1 h-3 w-3 shrink-0 opacity-50" />}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-56 p-0" align="start">
          <InlineEntityPicker
            className="border-0"
            items={options}
            selectedId={selectedId}
            onSelect={(id) => { onSelect(id); setOpen(false); }}
            searchPlaceholder={searchPlaceholder}
            emptyText={emptyText}
          />
        </PopoverContent>
      </Popover>
    </Field>
  );
}

function ColorField({
  color,
  colorOptions,
  onColorChange,
  placeholder,
  noColorLabel,
}: {
  color?: string;
  colorOptions: InlineColorOption[];
  onColorChange?: (color: string) => void;
  placeholder: string;
  noColorLabel: string;
}) {
  const [open, setOpen] = React.useState(false);
  const selected = colorOptions.find((option) => option.id === color);
  const selectedColor = selected?.hex;
  const selectedLabel = selected?.label ?? placeholder;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-7 w-full justify-between px-2 text-xs font-normal">
          <span className="flex min-w-0 items-center gap-1.5">
            <span
              className="h-3.5 w-3.5 shrink-0 rounded-sm border border-border"
              style={selectedColor ? { backgroundColor: selectedColor } : undefined}
            />
            <span className="truncate text-muted-foreground">{selectedLabel}</span>
          </span>
          <ChevronsUpDown className="ml-1 h-3 w-3 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-2" align="start">
        <div className="grid grid-cols-6 gap-1.5">
          <button
            type="button"
            className="h-6 rounded-sm border border-border bg-background text-[10px] text-muted-foreground hover:bg-muted"
            onClick={() => { onColorChange?.(''); setOpen(false); }}
            title={noColorLabel}
          >
            -
          </button>
          {colorOptions.map((color) => (
            <button
              key={color.id}
              type="button"
              className="h-6 rounded-sm border border-border ring-offset-background hover:ring-2 hover:ring-ring"
              style={{ backgroundColor: color.hex }}
              onClick={() => { onColorChange?.(color.id); setOpen(false); }}
              title={color.label ?? color.id}
            />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function formatMinutesLabel(minutes: number, hourLabel: string, minuteLabel: string): string {
  if (minutes < 60) return `${minutes} ${minuteLabel}`;
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining === 0 ? `${hours} ${hourLabel}` : `${hours} ${hourLabel} ${remaining} ${minuteLabel}`;
}

function TimeScrollSelect({
  value,
  displayValue,
  options,
  onSelect,
}: {
  /** The option value to match against (drives the check mark + scroll-into-view). */
  value: string;
  /** Optional label shown in the closed trigger when it differs from `value`. */
  displayValue?: string;
  options: { value: string; label: string }[];
  onSelect: (value: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const selectedRef = React.useRef<HTMLButtonElement>(null);

  // When the list opens, scroll the currently-selected option into view (and
  // centered) so it's visible/marked instead of the list starting at 00:00.
  React.useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      selectedRef.current?.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(id);
  }, [open]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-7 w-full justify-between px-2 text-xs font-semibold">
          <span>{displayValue ?? value}</span>
          <ChevronsUpDown className="ml-1 h-3 w-3 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        {/* Lista accesible: también la usa el asistente para elegir la hora que se le dicta. */}
        <div role="listbox" className="max-h-48 overflow-y-auto py-1">
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <button
                key={option.value}
                ref={isSelected ? selectedRef : undefined}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={cn(
                  'flex h-7 w-full items-center gap-1.5 px-2 text-left text-xs hover:bg-accent',
                  isSelected && 'bg-accent font-semibold',
                )}
                onClick={() => { onSelect(option.value); setOpen(false); }}
              >
                <Check className={cn('h-3 w-3 shrink-0', isSelected ? 'opacity-100' : 'opacity-0')} />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Compact in-canvas appointment creation form rendered inside a draft card. Room
 * and doctor are pre-filled from the view but editable; only duration is editable
 * among the time fields. Background is a very light violet.
 */
export function InlineAppointmentDraft({
  variant = 'default',
  date,
  endTime,
  durationMin,
  onDurationChange,
  onDateChange,
  onStartTimeChange,
  color,
  colorOptions = [],
  onColorChange,
  calendar,
  onCalendarChange,
  calendarOptions,
  doctor,
  onDoctorChange,
  doctorOptions,
  patient,
  onPatientChange,
  services,
  onServicesChange,
  appointmentId,
  technicianId = null,
  onTechnicianChange,
  notes,
  onNotesChange,
  importedFromGoogle = false,
  summary = '',
  onSummaryChange,
  walkIn = false,
  onWalkInChange,
  overlapWarning,
  availabilityStatus = 'idle',
  patientDebt,
  cancelledCount,
  onViewStatement,
  isSaving,
  onSave,
  onCancel,
  accentColor,
  onCreatePatient,
  onRequestCreatePatient,
  onEditPatient,
  canCreatePatient = false,
  canEditPatient = false,
  title,
  saveLabel,
}: InlineAppointmentDraftProps) {
  const t = useTranslations('AppointmentsPage.inlineCreate');
  const [serviceOpen, setServiceOpen] = React.useState(false);
  const [createPatientToken, setCreatePatientToken] = React.useState(0);
  // Start time is read-only until clicked; while editing we hide "→ end" so the
  // input fits on a single line.
  const [editingStart, setEditingStart] = React.useState(false);
  // Guardar sin paciente no se deshabilita: el host avisa con un toast y el
  // selector se pinta en rojo, en vez de un botón gris que no explica nada.
  const [saveAttempted, setSaveAttempted] = React.useState(false);
  const patientMissing = !patient?.id && !importedFromGoogle;
  // Sin calendario la cita no aparece en ninguna agenda (ni toma sede): siempre es obligatorio.
  const calendarMissing = !calendar;
  const handleSaveClick = () => {
    setSaveAttempted(true);
    onSave();
  };
  const hasDebt = (patientDebt?.length ?? 0) > 0;
  const startMinutes = date.getHours() * 60 + date.getMinutes();
  const startTimeValue = format(date, 'HH:mm');
  const formatDurationLabel = React.useCallback((minutes: number) => formatMinutesLabel(minutes, t('hoursShort'), t('minutesShort')), [t]);

  const toggleService = (svc: Service) => {
    const exists = services.some((s) => s.id === svc.id);
    onServicesChange(exists ? services.filter((s) => s.id !== svc.id) : [...services, svc]);
  };

  const handleDateInputChange = (value: string) => {
    if (!onDateChange || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
    const [year, month, day] = value.split('-').map((part) => Number(part));
    if (!year || !month || !day) return;
    onDateChange(new Date(year, month - 1, day, date.getHours(), date.getMinutes(), 0, 0));
  };

  const handleStartTimeInputChange = (value: string) => {
    if (!onStartTimeChange) return;
    const [h, m] = value.split(':').map((n) => parseInt(n, 10));
    if (!Number.isNaN(h) && !Number.isNaN(m)) onStartTimeChange(h, m);
  };

  const startTimeOptions = React.useMemo(() => {
    const options: { value: string; label: string }[] = [];
    const startTimeStep = 5;
    for (let minutes = 0; minutes < 24 * 60; minutes += startTimeStep) {
      const hours = Math.floor(minutes / 60);
      const mins = minutes % 60;
      const value = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
      options.push({ value, label: value });
    }
    if (!options.some((option) => option.value === startTimeValue)) {
      options.push({ value: startTimeValue, label: startTimeValue });
      options.sort((a, b) => a.value.localeCompare(b.value));
    }
    return options;
  }, [startTimeValue]);

  const endTimeOptions = React.useMemo(() => {
    const options: { value: string; label: string }[] = [];
    const endTimeStep = 5;
    const minEndDuration = 10;
    const maxDuration = (24 * 60) - startMinutes;
    for (let minutes = minEndDuration; minutes <= maxDuration; minutes += endTimeStep) {
      const total = startMinutes + minutes;
      const hours = Math.floor(total / 60);
      const mins = total % 60;
      const value = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
      options.push({ value: String(minutes), label: `${value} (${formatDurationLabel(minutes)})` });
    }
    if (durationMin > 0 && !options.some((option) => Number(option.value) === durationMin)) {
      options.push({ value: String(durationMin), label: `${endTime} (${formatDurationLabel(durationMin)})` });
      options.sort((a, b) => Number(a.value) - Number(b.value));
    }
    return options;
  }, [durationMin, endTime, formatDurationLabel, startMinutes]);

  const handleCreatePatientClick = () => {
    if (onRequestCreatePatient) {
      onRequestCreatePatient('');
      return;
    }
    setCreatePatientToken((token) => token + 1);
    onCreatePatient?.();
  };

  const roomField = (
    <PickerField
      helpId="appointments.field.calendar"
      icon={Building2}
      valueLabel={calendar?.name}
      valueColor={calendar?.color}
      placeholder={t('selectRoom')}
      options={calendarOptions.map((c) => ({ id: String(c.id), name: c.name, color: c.color }))}
      selectedId={calendar ? String(calendar.id) : undefined}
      onSelect={(id) => onCalendarChange(calendarOptions.find((c) => String(c.id) === id) ?? null)}
      searchPlaceholder={t('searchRoom')}
      emptyText={t('noRooms')}
      invalid={saveAttempted && calendarMissing}
    />
  );

  const { context: studyOrderContext } = useStudyOrderScheduling();
  const [studyOrderId, setStudyOrderId] = React.useState<string | null>(null);

  /**
   * Con una operación de agendado en curso, paciente, orden y doctor quedan
   * fijados. El operario va a estar probando calendarios, sedes y horarios
   * hasta dar con el mejor hueco, y en ese ir y venir es fácil cambiar por
   * accidente a quién pertenece la cita. Los servicios quedan editables: puede
   * hacer falta agendar sólo parte de la orden en este turno.
   *
   * La salida es "Cancelar operación" en el aviso, que es explícita.
   */
  const isStudyOrderLocked = !!studyOrderContext;

  const doctorField = (
    <PickerField
      helpId="appointments.field.doctor"
      icon={UserCog}
      valueLabel={doctor?.name}
      valueColor={doctor?.color}
      placeholder={t('selectDoctor')}
      options={doctorOptions.map((d) => ({ id: String(d.id), name: d.name, color: d.color }))}
      selectedId={doctor ? String(doctor.id) : undefined}
      onSelect={(id) => onDoctorChange(doctorOptions.find((d) => String(d.id) === id) ?? null)}
      searchPlaceholder={t('searchDoctor')}
      emptyText={t('noDoctors')}
      // Agendando para una orden, el doctor es el derivador y no se cambia: la
      // cita tiene que quedar a nombre de quien pidió el estudio.
      disabled={isStudyOrderLocked && !!studyOrderContext?.doctorId}
    />
  );

  const patientSelector = (
    <UserSelector
      filterType="PACIENTE"
      isSales
      value={patient?.id}
      selectedUserName={patient?.name}
      onValueChange={(_, u) => onPatientChange(u ?? null)}
      openCreateToken={createPatientToken}
      onRequestCreate={onRequestCreatePatient}
      triggerText={t('selectPatient')}
      placeholder={t('searchPatient')}
      aria-invalid={(saveAttempted && patientMissing) || undefined}
      className="h-7 px-2 text-xs font-normal"
      disabled={isStudyOrderLocked}
    />
  );

  /**
   * Orden de estudio de esta cita. Vale lo mismo que en el diálogo completo: en
   * modo personalizado la agenda abre esta tarjeta en vez del diálogo, así que
   * sin esto la operación de agendado quedaba sin forma de elegir la orden.
   */

  React.useEffect(() => {
    setStudyOrderId(studyOrderContext?.orderId ?? null);
  }, [studyOrderContext?.orderId]);

  const loadStudyOrderServices = React.useCallback(async (serviceIds: string[]) => {
    if (serviceIds.length === 0) return;
    const resolved = await fetchServicesByIds(serviceIds).catch(() => [] as Service[]);
    if (resolved.length === 0) return;
    // Se suman a lo que ya haya elegido el operario, sin pisarlo.
    const existing = new Set(services.map((s: Service) => String(s.id)));
    const added = resolved.filter((s: Service) => !existing.has(String(s.id)));
    if (added.length > 0) onServicesChange([...services, ...added]);
  }, [services, onServicesChange]);

  /**
   * Quién ejecuta la cita. No es el doctor de arriba: ése es el derivador, y es
   * lo que hace que la cita aparezca en su agenda. Éste es el técnico que la va
   * a ver en su panel de Tareas.
   */
  const technicianField = onTechnicianChange ? (
    <Field icon={HardHat}>
      <TechnicianPicker
        compact
        appointmentId={appointmentId ?? null}
        value={technicianId}
        onChange={onTechnicianChange}
      />
    </Field>
  ) : null;

  const studyOrderField = (
    <Field icon={ClipboardList}>
      <StudyOrderPicker
        compact
        appointmentId={appointmentId ?? null}
        patientId={patient?.id ?? null}
        value={studyOrderId}
        onChange={setStudyOrderId}
        disabled={isStudyOrderLocked}
        // Sólo en altas: editando, los servicios de la cita ya están guardados.
        onServicesResolved={appointmentId ? undefined : (ids) => void loadStudyOrderServices(ids)}
      />
    </Field>
  );

  const serviceField = (
    <>
      <Field icon={Stethoscope} helpId="appointments.field.services">
        <Popover open={serviceOpen} onOpenChange={setServiceOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="h-7 w-full justify-between px-2 text-xs font-normal">
              <span className="truncate text-muted-foreground">
                {services.length > 0 ? t('servicesSelected', { count: services.length }) : t('selectService')}
              </span>
              <ChevronsUpDown className="ml-1 h-3 w-3 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-56 p-0" align="start">
            <InlineServicePicker
              selected={services}
              onToggle={toggleService}
              searchPlaceholder={t('searchService')}
              emptyText={t('noServices')}
              createLabel={(name) => t('createService', { name })}
            />
          </PopoverContent>
        </Popover>
      </Field>
      {services.length > 0 && (
        <div className="flex flex-wrap gap-1 pl-5">
          {services.map((svc) => (
            <Badge key={svc.id} variant="secondary" className="gap-0.5 px-1.5 py-0 text-[10px] font-normal">
              {svc.name}
              <button type="button" onClick={() => toggleService(svc)} className="hover:text-destructive">
                <X className="h-2.5 w-2.5" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </>
  );

  return (
    <div
      className="flex max-h-[85vh] w-full flex-col gap-2 overflow-auto rounded-lg border border-l-4 border-border bg-card p-2 text-xs text-card-foreground shadow-xl ring-1 ring-black/5 dark:shadow-2xl dark:ring-white/10"
      style={accentColor ? { borderLeftColor: accentColor } : undefined}
    >
      {/* Header: title + close */}
      <div className="flex items-center justify-between rounded-md border border-border/70 bg-muted/30 px-2 py-1.5">
        <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-foreground">
          {accentColor && <span className="h-2.5 w-2.5 shrink-0 rounded-sm shadow-sm ring-1 ring-black/10 dark:ring-white/20" style={{ backgroundColor: accentColor }} />}
          <span className="truncate">{title ?? t('title')}</span>
        </span>
        <button type="button" onClick={onCancel} className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-background hover:text-foreground" aria-label={t('cancel')}>
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      {availabilityStatus === 'unavailable' ? (
        <span role="status" className="flex items-center gap-1 text-[11px] font-medium text-destructive">
          <AlertTriangle className="h-3 w-3 shrink-0" />
          {t('slotUnavailable')}
        </span>
      ) : overlapWarning ? (
        <span className="flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
          <AlertTriangle className="h-3 w-3 shrink-0" />
          {t('overlapWarning')}
        </span>
      ) : null}
      {availabilityStatus === 'checking' && (
        <span role="status" className="flex items-center gap-1 text-[11px] text-muted-foreground">
          <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
          {t('checkingAvailability')}
        </span>
      )}

      {importedFromGoogle && (
        <div className="space-y-1 rounded-md border border-[#4285F4]/30 bg-[#4285F4]/5 p-2">
          <span className="flex items-center gap-1 text-[11px] font-medium text-[#4285F4]">
            <CalendarDays className="h-3 w-3 shrink-0" />
            {t('importedFromGoogle')}
          </span>
          <Input
            value={summary}
            onChange={(e) => onSummaryChange?.(e.target.value)}
            placeholder={t('summaryPlaceholder')}
            className="h-7 px-2 text-xs"
          />
        </div>
      )}

      {variant === 'custom' ? (
        <>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 sm:gap-3">
            <CustomField label={t('date')} helpId="appointments.field.date">
              <div className="relative">
                <CalendarDays className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="date"
                  value={format(date, 'yyyy-MM-dd')}
                  onChange={(e) => handleDateInputChange(e.target.value)}
                  className="h-7 pl-7 pr-2 text-xs"
                />
              </div>
            </CustomField>

            <CustomField label={t('background')}>
              <div className="relative">
                <Palette className="pointer-events-none absolute left-2 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <div className="pl-6">
                  <ColorField
                    color={color}
                    colorOptions={colorOptions}
                    onColorChange={onColorChange}
                    placeholder={t('noBackground')}
                    noColorLabel={t('noBackground')}
                  />
                </div>
              </div>
            </CustomField>
          </div>

          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 sm:gap-3">
            <CustomField label={t('from')} helpId="appointments.field.time">
              <TimeScrollSelect
                value={startTimeValue}
                options={startTimeOptions}
                onSelect={handleStartTimeInputChange}
              />
            </CustomField>

            <CustomField label={t('to')}>
              <TimeScrollSelect
                value={String(durationMin || 0)}
                displayValue={`${endTime} (${formatDurationLabel(durationMin || 0)})`}
                options={endTimeOptions}
                onSelect={(value) => onDurationChange(Math.max(0, parseInt(value, 10) || 0))}
              />
            </CustomField>
          </div>

          <CustomField label={t('patient')} helpId="appointments.field.patient">
            <div className="flex items-center gap-1">
              <div className="min-w-0 flex-1">{patientSelector}</div>
              {canCreatePatient && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  onClick={handleCreatePatientClick}
                  title={t('addPatient')}
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              )}
              {patient && canEditPatient && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  onClick={onEditPatient}
                  title={t('editPatient')}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </CustomField>

          <CustomField label={t('annotation')} helpId="appointments.field.notes">
            <Textarea
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder={t('notePlaceholder')}
              rows={2}
              className="min-h-[2.25rem] resize-none px-2 py-1 text-xs"
            />
          </CustomField>

          <div className="rounded-md border border-border/70 bg-muted/20 p-2">
            <div className="space-y-1.5">
              {roomField}
              {doctorField}
              {studyOrderField}
              {technicianField}
          {serviceField}
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Room (calendar) */}
          {roomField}

          {/* Doctor */}
          {doctorField}

          {/* Time: start (click to edit) → end + duration. While editing the start,
              the "→ end" is hidden so the time input fits on one line. */}
          <Field icon={Clock} helpId="appointments.field.time">
            <div className="flex items-center gap-1.5">
              {onStartTimeChange && editingStart ? (
                <Input
                  type="time"
                  autoFocus
                  value={format(date, 'HH:mm')}
                  onChange={(e) => handleStartTimeInputChange(e.target.value)}
                  onBlur={() => setEditingStart(false)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') setEditingStart(false); }}
                  className="h-7 w-[5.5rem] px-1.5 text-xs font-semibold"
                />
              ) : onStartTimeChange ? (
                <button
                  type="button"
                  onClick={() => setEditingStart(true)}
                  className="font-semibold text-foreground underline-offset-2 hover:underline"
                >
                  {format(date, 'HH:mm')}
                </button>
              ) : (
                <span className="font-semibold text-foreground">{format(date, 'HH:mm')}</span>
              )}
              {!editingStart && <span className="font-semibold text-foreground">→ {endTime}</span>}
              <span className="ml-auto text-muted-foreground">{t('duration')}</span>
              <Input
                type="number"
                min={5}
                step={5}
                value={durationMin || ''}
                onChange={(e) => onDurationChange(Math.max(0, parseInt(e.target.value, 10) || 0))}
                className="h-7 w-14 px-1.5 text-xs"
              />
            </div>
          </Field>

          {/* Patient */}
          <Field icon={UserRound} helpId="appointments.field.patient">{patientSelector}</Field>
        </>
      )}

      {/* Debt warning */}
      {patient && hasDebt && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-2 py-1 dark:bg-destructive/15">
          <span className="flex items-center gap-1 text-[11px] font-medium text-destructive">
            <AlertTriangle className="h-3 w-3 shrink-0" />
            {patientDebt!.map((d) => `${d.currency} ${d.amount.toLocaleString('es-UY', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`).join(' · ')}
          </span>
          {onViewStatement && (
            <button type="button" onClick={onViewStatement} className="flex items-center gap-1 text-[11px] font-medium text-primary hover:underline" title={t('viewStatement')}>
              <FileText className="h-3 w-3" />
            </button>
          )}
        </div>
      )}

      {/* Cancelled appointments count */}
      {patient && (cancelledCount ?? 0) > 0 && (
        <span className="flex items-center gap-1 pl-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
          <CalendarX2 className="h-3 w-3 shrink-0" />
          {t('cancelledAppointments', { count: cancelledCount! })}
        </span>
      )}

      {variant !== 'custom' && (
        <>
          {/* Service */}
          {studyOrderField}
          {technicianField}
          {serviceField}

          {/* Note */}
          <Field icon={StickyNote} helpId="appointments.field.notes">
            <Textarea
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder={t('notePlaceholder')}
              rows={2}
              className="min-h-[2.25rem] resize-none px-2 py-1 text-xs"
            />
          </Field>
        </>
      )}

      {onWalkInChange && !importedFromGoogle && (
        <label className="flex cursor-pointer items-center gap-1.5 pl-0.5 text-[11px] font-medium text-foreground" data-help-id="appointments.field.walk-in">
          <Checkbox
            checked={walkIn}
            onCheckedChange={(checked) => onWalkInChange(checked === true)}
            className="h-3.5 w-3.5"
          />
          {t('walkIn')}
        </label>
      )}

      {/* Actions */}
      <div className="mt-auto flex items-center justify-end gap-1.5 border-t border-border/70 pt-2">
        <Button variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={onCancel} disabled={isSaving}>
          {t('cancel')}
        </Button>
        <Button size="sm" className="h-7 gap-1 px-2.5 text-xs" data-help-id="appointments.btn.save" onClick={handleSaveClick} disabled={isSaving}>
          {isSaving && <Loader2 className="h-3 w-3 animate-spin" />}
          {saveLabel ?? t('save')}
        </Button>
      </div>
    </div>
  );
}
