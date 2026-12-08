'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { addMinutes, differenceInMinutes, format, parseISO } from 'date-fns';
import { useLocale, useTranslations } from 'next-intl';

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

import { InlineAppointmentDraft } from '@/components/calendar/inline-appointment-draft';
import { CopyAppointmentSlotButton } from '@/components/appointments/copy-appointment-slot-button';
import { GOOGLE_CALENDAR_COLORS } from '@/components/calendar/calendar-constants';

import { API_ROUTES } from '@/constants/routes';
import { useSlotAvailability } from '@/hooks/use-slot-availability';
import { useToast } from '@/hooks/use-toast';
import { toLocalISOString } from '@/lib/utils';
import { resolveAppointmentSedeName } from '@/lib/appointment-slot-text';
import { sumServicesDuration, withServiceDurations } from '@/lib/appointment-duration';
import { findDoctorCalendar, getSoleDoctor } from '@/lib/sole-doctor';
import api from '@/services/api';
import { fetchAppointmentCalendars, fetchAppointmentDoctors } from '@/services/appointments';

import type { Appointment, Calendar as CalendarType, Service, User as UserType } from '@/lib/types';

/** Duración por defecto de una cita nueva, en minutos. */
const DEFAULT_DURATION_MINUTES = 30;

interface DraftState {
  date: Date;
  durationMin: number;
  patient: UserType | null;
  services: Service[];
  doctor: UserType | null;
  calendar: CalendarType | null;
  notes: string;
  color?: string;
  /** "Sin turno (atendido en el momento)". `undefined` = la cita editada no trajo el
   *  dato y no se tocó: no se manda y el backend conserva el valor. */
  isWalkIn?: boolean;
  /** Seteado cuando se está editando una cita existente (vs. creando una). */
  editing: Appointment | null;
}

interface InlineAppointmentDraftHostProps {
  /** Cita a editar, o `null` para crear una nueva. */
  appointment?: Appointment | null;
  /** Paciente de la cita. Queda fijo: esta vía siempre opera sobre un paciente. */
  patient: UserType;
  /** Agendas y doctores. Si no se pasan, el host los carga solo al abrirse: así una
   *  pantalla que no los tenga a mano (la hoja de detalle del paciente) puede montar
   *  la tarjeta sin replicar esas consultas. */
  calendars?: CalendarType[];
  doctors?: UserType[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Se llama después de guardar con éxito, para que el consumidor refresque. */
  onSaved?: () => void;
  /** `calendar_settings.check_availability`: verifica el horario contra el backend mientras se edita. */
  checkAvailability?: boolean;
}

const colorHexById = new Map(GOOGLE_CALENDAR_COLORS.map((c) => [c.id, c.hex]));
const colorIdByHex = new Map(GOOGLE_CALENDAR_COLORS.map((c) => [c.hex.toLowerCase(), c.id]));

/**
 * Color propio de la cita como id de paleta. El calendario ya lo resuelve en `colorId`
 * (`''` = sin color propio; ahí `color` es el heredado de servicio/doctor/agenda y no
 * sirve). Las demás pantallas (línea de tiempo de la ficha, Pacientes) arman la cita
 * desde `/users_appointments` y solo traen `color` crudo, que la BD guarda como id de
 * paleta o como hex: se traduce igual que en el calendario.
 */
function resolveOwnColorId(appointment: Appointment): string | undefined {
  if (appointment.colorId !== undefined) return appointment.colorId || undefined;
  const raw = (appointment.color ?? '').trim();
  if (!raw) return undefined;
  if (colorHexById.has(raw)) return raw;
  return colorIdByHex.get(raw.toLowerCase());
}

/**
 * Monta la tarjeta inline de cita —la misma del calendario— fuera del calendario,
 * para crear o editar una cita desde el perfil del paciente.
 *
 * Trae su propio guardado en vez de reusar el del calendario: ese está atado al estado
 * de la grilla (bloqueo por horarios de la clínica, huecos, refresco de la vista) y acá
 * no hay nada de eso cargado. Lo que sí se comparte es la tarjeta, que es lo que el
 * usuario ve y lo que importa mantener idéntico.
 */
export function InlineAppointmentDraftHost({
  appointment,
  patient,
  calendars: calendarsProp,
  doctors: doctorsProp,
  open,
  onOpenChange,
  onSaved,
  checkAvailability = false,
}: InlineAppointmentDraftHostProps) {
  const tToasts = useTranslations('AppointmentsPage.toasts');
  const tInline = useTranslations('AppointmentsPage.inlineCreate');
  const tColumns = useTranslations('AppointmentsColumns');
  const locale = useLocale();
  // Mismo diálogo de descarte que usa el calendario para esta misma tarjeta.
  const tConfirmClose = useTranslations('ConfirmCloseDialog');
  const { toast } = useToast();

  const [draft, setDraft] = React.useState<DraftState | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isDiscardOpen, setIsDiscardOpen] = React.useState(false);

  // Cargados solo cuando el consumidor no los provee.
  const [loadedCalendars, setLoadedCalendars] = React.useState<CalendarType[]>([]);
  const [loadedDoctors, setLoadedDoctors] = React.useState<UserType[]>([]);
  const [dataReady, setDataReady] = React.useState(false);
  const needsData = !calendarsProp || !doctorsProp;
  React.useEffect(() => {
    if (!open || !needsData) return;
    let active = true;
    Promise.all([fetchAppointmentCalendars(), fetchAppointmentDoctors()]).then(([cals, docs]) => {
      if (!active) return;
      setLoadedCalendars(cals);
      setLoadedDoctors(docs);
      setDataReady(true);
    });
    return () => { active = false; };
  }, [open, needsData]);

  const calendars = calendarsProp ?? loadedCalendars;
  const doctors = doctorsProp ?? loadedDoctors;

  const availabilityStatus = useSlotAvailability(
    checkAvailability && open && draft?.calendar && !draft.editing?.imported_from_google
      ? {
          start: draft.date,
          end: addMinutes(draft.date, draft.durationMin || DEFAULT_DURATION_MINUTES),
          doctorId: draft.doctor?.id ? String(draft.doctor.id) : undefined,
          calendarId: String(draft.calendar.id),
          patientId: draft.patient?.id ? String(draft.patient.id) : undefined,
          appointmentId: draft.editing?.id ? String(draft.editing.id) : undefined,
        }
      : null,
  );

  // Se arma UNA vez por apertura. El ref es lo que evita que un cambio de identidad en
  // `calendars`/`doctors`/`patient` —o la llegada de los datos que carga el host— vuelva
  // a ejecutar esto y borre lo que el usuario venía editando.
  const initializedRef = React.useRef(false);
  React.useEffect(() => {
    if (!open) {
      initializedRef.current = false;
      setDataReady(false);
      setDraft(null);
      return;
    }
    if (initializedRef.current) return;
    // Sin agendas ni doctores todavía, esperar: si no, una cita existente arrancaría
    // sin agenda ni doctor resueltos.
    if (needsData && !dataReady) return;
    initializedRef.current = true;

    if (appointment) {
      const startStr = appointment.start?.dateTime;
      const start = startStr ? parseISO(startStr.replace(/Z$/, '')) : new Date();
      const endStr = appointment.end?.dateTime;
      const end = endStr ? parseISO(endStr.replace(/Z$/, '')) : addMinutes(start, DEFAULT_DURATION_MINUTES);
      const durationMin = Math.max(5, Math.round((end.getTime() - start.getTime()) / 60000)) || DEFAULT_DURATION_MINUTES;

      setDraft({
        date: start,
        durationMin,
        patient,
        services: appointment.services ?? [],
        doctor: doctors.find((d) => String(d.id) === String(appointment.doctorId)) ?? null,
        calendar: calendars.find((c) => String(c.id) === String(appointment.calendar_source_id)) ?? null,
        notes: appointment.notes ?? '',
        color: resolveOwnColorId(appointment),
        isWalkIn: appointment.is_walk_in,
        editing: appointment,
      });
      // El listado de citas no siempre trae la duración de los servicios: sin ella,
      // agregar o quitar uno recalcularía el total como si los demás duraran 0.
      const initialServices = appointment.services ?? [];
      if (initialServices.some((s) => !s.duration_minutes)) {
        withServiceDurations(initialServices).then((enriched) => {
          const durations = new Map(enriched.map((s) => [String(s.id), s.duration_minutes]));
          setDraft((d) => (d && d.editing?.id === appointment.id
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
      return;
    }

    const next = new Date();
    next.setMinutes(0, 0, 0);
    setDraft({
      date: addMinutes(next, 60),
      durationMin: DEFAULT_DURATION_MINUTES,
      patient,
      services: [],
      doctor: null,
      calendar: null,
      notes: '',
      isWalkIn: false,
      editing: null,
    });
  }, [open, appointment, patient, calendars, doctors, needsData, dataReady]);

  // Con un solo doctor activo (doctor independiente) la cita nueva sale con él elegido,
  // y con su agenda si todavía no hay una. Aparte del armado de arriba porque la lista
  // que pasa el consumidor puede llegar con la tarjeta ya abierta. Una vez por apertura:
  // si el usuario lo quita, no vuelve. Lo que se puso solo queda anotado para que
  // cerrar sin tocar nada no pida confirmación de descarte.
  const soleDoctor = React.useMemo(() => getSoleDoctor(doctors), [doctors]);
  const autoFilledRef = React.useRef<{ doctorId: string; calendarId: string | null } | null>(null);
  React.useEffect(() => {
    if (!open) {
      autoFilledRef.current = null;
      return;
    }
    if (!draft || draft.editing || !soleDoctor || autoFilledRef.current) return;
    if (draft.doctor) {
      // Ya hay doctor (lo eligió el usuario antes de que llegara la lista): no se toca.
      autoFilledRef.current = { doctorId: '', calendarId: null };
      return;
    }
    const calendar = draft.calendar ?? findDoctorCalendar(soleDoctor, calendars);
    autoFilledRef.current = {
      doctorId: String(soleDoctor.id),
      calendarId: !draft.calendar && calendar ? String(calendar.id) : null,
    };
    setDraft((d) => (d && !d.editing && !d.doctor ? { ...d, doctor: soleDoctor, calendar: d.calendar ?? calendar } : d));
  }, [open, draft, soleDoctor, calendars]);

  const handleSave = React.useCallback(async () => {
    if (!draft) return;

    const { date: start, durationMin, patient: draftPatient, doctor, calendar, services, editing } = draft;
    if (!calendar) {
      toast({ variant: 'destructive', title: tToasts('missingInfoTitle'), description: tToasts('fillRequired') });
      return;
    }
    if (!draftPatient?.id) {
      toast({ variant: 'destructive', title: tToasts('missingInfoTitle'), description: tToasts('patientRequired') });
      return;
    }

    setIsSaving(true);
    try {
      const end = addMinutes(start, durationMin || DEFAULT_DURATION_MINUTES);
      const svcNames = services.map((s) => s.name).join(', ');
      // El summary de una cita importada de Google es el título del evento y no se
      // regenera; esta vía no lo edita, así que se reenvía tal cual.
      const summary = editing?.imported_from_google
        ? editing.summary
        : (svcNames ? `${draftPatient.name} - ${svcNames}` : draftPatient.name);

      const payload: Record<string, unknown> = {
        mode: editing ? 'update' : 'create',
        start: toLocalISOString(start),
        end: toLocalISOString(end),
        doctor_id: doctor?.id || '',
        doctor_name: doctor?.name || '',
        doctor_email: doctor?.email || '',
        patient_id: draftPatient.id,
        patient_name: draftPatient.name,
        patient_email: draftPatient.email || '',
        patient_phone: draftPatient.phone_number || '',
        summary,
        service_ids: services.map((s) => s.id),
        service_names: svcNames,
        notes: draft.notes || '',
        calendar_source_id: String(calendar.id),
        color: draft.color,
        quote_id: editing?.quote_id ?? null,
      };
      if (draft.isWalkIn !== undefined) payload.is_walk_in = draft.isWalkIn;
      if (editing) {
        payload.appointment_id = editing.id;
        payload.google_event_id = editing.googleEventId;
        if (editing.calendar_source_id) payload.old_calendar_source_id = editing.calendar_source_id;
      }

      const response = await api.post(API_ROUTES.APPOINTMENTS_UPSERT, payload);
      const result = Array.isArray(response) ? response[0] : response;
      if (result?.error || (result?.code && result.code >= 400)) {
        throw new Error(result?.message || 'Failed to save appointment');
      }

      toast({ title: editing ? tToasts('appointmentUpdated') : tToasts('appointmentCreated') });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({
        variant: 'destructive',
        title: tToasts('error'),
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setIsSaving(false);
    }
  }, [draft, toast, tToasts, onOpenChange, onSaved]);

  // Cerrar con cambios pide confirmación, igual que en el calendario.
  const requestClose = React.useCallback(() => {
    if (!draft) {
      onOpenChange(false);
      return;
    }
    // El doctor y la agenda puestos solos (único doctor) no cuentan como cambio.
    const auto = autoFilledRef.current;
    const doctorTouched = !!draft.doctor && String(draft.doctor.id) !== auto?.doctorId;
    const calendarTouched = !!draft.calendar && String(draft.calendar.id) !== auto?.calendarId;
    const touched = draft.services.length > 0 || draft.notes.trim() !== '' || doctorTouched || calendarTouched || draft.isWalkIn === true;
    if (touched && !draft.editing) {
      setIsDiscardOpen(true);
      return;
    }
    onOpenChange(false);
  }, [draft, onOpenChange]);

  if (!open || !draft) return null;

  const selectedColorHex = draft.color ? colorHexById.get(draft.color) : undefined;
  // Misma precedencia que en el calendario: color propio > servicio > doctor > agenda.
  const accentColor = selectedColorHex
    || draft.services[draft.services.length - 1]?.color
    || (draft.doctor as { color?: string } | null)?.color
    || (draft.calendar?.color ? colorHexById.get(draft.calendar.color) : undefined)
    || undefined;

  const isEditing = !!draft.editing;

  return (
    <>
      {/*
        Dialog de Radix, no el `CalendarInlineDraftOverlay` (portal plano) del calendario: este
        host se monta dentro de sheets modales (ficha del paciente). Un portal plano quedaba
        fuera de las capas de Radix: heredaba el `pointer-events: none` que el sheet pone en el
        body (no respondía a clics), el foco volvía al sheet y Esc cerraba el sheet entero.
        Como Dialog es una capa más arriba del sheet. El calendario sigue con el overlay plano
        porque su manejador de Esc se apaga si hay un `[role="dialog"]` abierto.
      */}
      <DialogPrimitive.Root open onOpenChange={(o) => { if (!o) requestClose(); }}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-background/55 backdrop-blur-[1px] dark:bg-background/70" />
          <DialogPrimitive.Content
            data-testid="inline-appointment-draft-dialog"
            aria-describedby={undefined}
            className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100vh-2rem)] w-[340px] max-w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto focus:outline-none sm:w-[520px]"
            // Igual que el overlay del calendario: el fondo no cierra la tarjeta, solo sus
            // acciones o Esc (que pasa por el cierre con confirmación).
            onPointerDownOutside={(e) => e.preventDefault()}
            onInteractOutside={(e) => e.preventDefault()}
            onEscapeKeyDown={(e) => {
              e.preventDefault();
              // Diferido: que el AlertDialog de descarte no reciba esta misma pulsación de Esc.
              if (!isSaving) window.setTimeout(requestClose, 0);
            }}
          >
            <DialogPrimitive.Title className="sr-only">
              {isEditing ? tInline('editTitle') : tInline('title')}
            </DialogPrimitive.Title>
        <InlineAppointmentDraft
          variant="custom"
          date={draft.date}
          endTime={format(addMinutes(draft.date, draft.durationMin || DEFAULT_DURATION_MINUTES), 'HH:mm')}
          durationMin={draft.durationMin}
          onDurationChange={(min) => setDraft((d) => (d ? { ...d, durationMin: min } : d))}
          onDateChange={(date) => setDraft((d) => (d ? { ...d, date } : d))}
          onStartTimeChange={(hours, minutes) => setDraft((d) => {
            if (!d) return d;
            const next = new Date(d.date);
            next.setHours(hours, minutes, 0, 0);
            return { ...d, date: next };
          })}
          color={draft.color}
          colorOptions={GOOGLE_CALENDAR_COLORS.map((color) => ({ id: color.id, hex: color.hex, label: color.id }))}
          onColorChange={(color) => setDraft((d) => (d ? { ...d, color } : d))}
          calendar={draft.calendar}
          onCalendarChange={(c) => setDraft((d) => (d ? { ...d, calendar: c } : d))}
          calendarOptions={calendars}
          doctor={draft.doctor}
          onDoctorChange={(doc) => setDraft((d) => (d ? { ...d, doctor: doc } : d))}
          doctorOptions={doctors}
          patient={draft.patient}
          // El paciente viene fijo del perfil: no se puede cambiar por esta vía.
          onPatientChange={() => { /* fijo */ }}
          services={draft.services}
          onServicesChange={(s) => setDraft((d) => {
            if (!d) return d;
            // Sin servicios vuelve a la duración de partida (la guardada al editar);
            // con servicios de duración desconocida se mantiene la actual.
            if (s.length === 0) {
              const startStr = d.editing?.start?.dateTime;
              const endStr = d.editing?.end?.dateTime;
              const original = startStr && endStr
                ? differenceInMinutes(parseISO(endStr.replace(/Z$/, '')), parseISO(startStr.replace(/Z$/, '')))
                : 0;
              return { ...d, services: s, durationMin: original > 0 ? original : DEFAULT_DURATION_MINUTES };
            }
            const total = sumServicesDuration(s);
            return { ...d, services: s, durationMin: total > 0 ? total : d.durationMin };
          })}
          notes={draft.notes}
          onNotesChange={(n) => setDraft((d) => (d ? { ...d, notes: n } : d))}
          walkIn={draft.isWalkIn === true}
          onWalkInChange={draft.editing?.imported_from_google ? undefined : (v) => setDraft((d) => (d ? { ...d, isWalkIn: v } : d))}
          availabilityStatus={availabilityStatus}
          isSaving={isSaving}
          onSave={handleSave}
          onCancel={requestClose}
          accentColor={accentColor}
          title={isEditing ? tColumns('edit') : undefined}
          saveLabel={isEditing ? tInline('update') : undefined}
          headerActions={draft.editing ? (
            <CopyAppointmentSlotButton
              appointment={draft.editing}
              sedeName={resolveAppointmentSedeName(draft.editing, calendars, [])}
              locale={locale}
              className="h-6 w-6 text-muted-foreground"
              data-help-id="appointments.btn.copy-slot"
            />
          ) : undefined}
        />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <AlertDialog open={isDiscardOpen} onOpenChange={setIsDiscardOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tConfirmClose('title')}</AlertDialogTitle>
            <AlertDialogDescription>{tConfirmClose('description')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tConfirmClose('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { setIsDiscardOpen(false); onOpenChange(false); }}
            >
              {tConfirmClose('confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
