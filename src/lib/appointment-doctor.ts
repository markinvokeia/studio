import type { Appointment, User } from '@/lib/types';

/**
 * Doctor de una cita para el formulario de edición. Si no está en la lista cargada (los
 * odontólogos derivantes no vienen en ella) se arma con los datos de la propia cita: con
 * `null` se guardaría sin doctor y el backend borraría el que tiene.
 */
export function resolveAppointmentDoctor(appointment: Appointment, doctors: User[]): User | null {
    if (!appointment.doctorId) return null;
    const id = String(appointment.doctorId);
    return doctors.find((d) => String(d.id) === id) ?? ({
        id,
        name: appointment.doctorName ?? '',
        email: appointment.doctorEmail ?? '',
        phone_number: '',
        is_active: true,
        avatar: '',
    } as User);
}
