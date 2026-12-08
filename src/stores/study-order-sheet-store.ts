import { create } from 'zustand';

/**
 * Detalle de una orden de estudio en un Sheet global, en sólo lectura.
 *
 * Vive en un store (y su host en el layout del staff) para que lo pueda abrir cualquier vista
 * efímera —la ventana flotante de la cita en modo personalizado, el sheet móvil— sin que el
 * detalle se desmonte cuando esa vista se cierra al pasar el foco al Sheet.
 */
interface StudyOrderSheetStore {
    orderId: string | null;
    orderNumber: string;
    open: (order: { id: string; order_number: string }) => void;
    close: () => void;
}

export const useStudyOrderSheet = create<StudyOrderSheetStore>((set) => ({
    orderId: null,
    orderNumber: '',
    open: (order) => set({ orderId: order.id, orderNumber: order.order_number }),
    close: () => set({ orderId: null, orderNumber: '' }),
}));
