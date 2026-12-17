import { create } from 'zustand';

/**
 * Operación de agendado en curso para una orden de estudio.
 *
 * Vive fuera del diálogo de cita a propósito. El operario entra desde la orden,
 * abre el diálogo, lo cierra, cambia de sede, se mueve por el calendario y
 * vuelve a abrirlo: durante todo eso tiene que seguir viendo que está agendando
 * para esa orden, y la cita que finalmente cree tiene que quedar atada a ella.
 * Guardarlo en el estado del diálogo lo perdería en el primer cierre.
 *
 * Mismo patrón que `billing-wizard-store`: un contexto global chico que sobrevive
 * a la navegación y se limpia explícitamente.
 */

export interface StudyOrderSchedulingContext {
    orderId: string;
    orderNumber: string;
    patientId?: string | null;
    patientName: string;
    /**
     * Derivador de la orden. Viaja en el contexto porque la cita tiene que
     * quedar a nombre de quien derivó — en Clínica Imagen el doctor de la cita
     * es el derivador, no el técnico que ejecuta. Se precarga y se bloquea para
     * que no se cambie por accidente al agendar.
     */
    doctorId?: string | null;
    doctorName?: string | null;
    /** Servicios pendientes de agendar, para precargarlos en la cita. */
    serviceIds: string[];
    /**
     * Sede que se eligió en la orden. La agenda se abre ya en esa sede (sus
     * calendarios y sus horarios), así el operario no tiene que buscarla.
     */
    sedeId?: string | null;
    /**
     * Pantalla de órdenes desde la que se salió a agendar, con sus filtros (estado, origen,
     * responsable, búsqueda, página) y la orden abierta: "Volver a órdenes" lleva ahí.
     */
    returnTo?: string | null;
}

/** La cita ya quedó atada: el aviso pasa a confirmarlo y a ofrecer la vuelta a las órdenes. */
export interface StudyOrderSchedulingResult {
    orderNumber: string;
    patientName: string;
    returnTo?: string | null;
}

interface StudyOrderSchedulingStore {
    context: StudyOrderSchedulingContext | null;
    finished: StudyOrderSchedulingResult | null;
    /** Se llegó a la agenda a ver la cita de una orden: el aviso ofrece volver a ella. */
    viewing: StudyOrderSchedulingResult | null;
    /** Arranca la operación: el aviso aparece y la cita que se cree se atará. */
    start: (context: StudyOrderSchedulingContext) => void;
    /** Termina la operación sin cita: el botón "Cancelar operación" del aviso. */
    clear: () => void;
    /** La cita quedó atada a la orden: termina la operación y deja el aviso de "listo". */
    finish: () => void;
    /** Cierra el aviso de "listo". */
    dismissFinished: () => void;
    showViewing: (viewing: StudyOrderSchedulingResult) => void;
    dismissViewing: () => void;
}

export const useStudyOrderScheduling = create<StudyOrderSchedulingStore>((set) => ({
    context: null,
    finished: null,
    viewing: null,
    start: (context) => set({ context, finished: null, viewing: null }),
    clear: () => set({ context: null }),
    finish: () => set((state) => ({
        context: null,
        finished: state.context
            ? { orderNumber: state.context.orderNumber, patientName: state.context.patientName, returnTo: state.context.returnTo ?? null }
            : null,
    })),
    dismissFinished: () => set({ finished: null }),
    showViewing: (viewing) => set({ viewing, finished: null }),
    dismissViewing: () => set({ viewing: null }),
}));
