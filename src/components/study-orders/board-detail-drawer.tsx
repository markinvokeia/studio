'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useTranslations } from 'next-intl';

import { SheetOverlay, SheetPortal } from '@/components/ui/sheet';

import { cn } from '@/lib/utils';

/**
 * Detalle de una orden sobre el Tablero: un Sheet que entra desde la derecha. Va en un portal
 * por encima de todo (menú, encabezado, avisos de la agenda), con velo, foco atrapado adentro y
 * Escape para cerrarlo, igual que el resto de los paneles laterales de la app.
 *
 * El ancho se ajusta arrastrando el borde izquierdo (se recuerda) y `expanded` lo lleva a toda la
 * pantalla. En pantallas angostas (celular) ocupa todo.
 *
 * Los diálogos que se abren desde el detalle (confirmar, anular, editar) quedan encima: Radix
 * apila las capas y Escape cierra primero la de arriba.
 */

export interface BoardDetailDrawerProps {
    open: boolean;
    /** Escape lo cierra; la X del detalle llama a lo mismo por su cuenta. */
    onClose: () => void;
    /** A toda la pantalla. */
    expanded: boolean;
    /** Nombre del panel para lectores de pantalla. */
    label: string;
    children: React.ReactNode;
}

const STORAGE_KEY = 'study-orders-board-drawer-width';
/** Sin un ancho elegido por la persona, abre ocupando esta parte de la pantalla. */
const DEFAULT_FRACTION = 0.7;
const MIN_WIDTH = 420;
/** Lo mínimo del tablero que tiene que seguir viéndose al costado al agrandar el panel. */
const BOARD_PEEK = 96;
/** Por debajo de este ancho de pantalla el panel la ocupa toda. */
const FULL_BELOW = 720;

function useViewportWidth(): number {
    const [width, setWidth] = React.useState(0);
    React.useEffect(() => {
        const update = () => setWidth(window.innerWidth);
        update();
        window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, []);
    return width;
}

export function BoardDetailDrawer({ open, onClose, expanded, label, children }: BoardDetailDrawerProps) {
    const t = useTranslations('StudyOrdersPage.board');
    const viewportWidth = useViewportWidth();
    /** Ancho elegido arrastrando el borde; null = el de por defecto (proporcional a la pantalla). */
    const [width, setWidth] = React.useState<number | null>(null);
    const [isResizing, setIsResizing] = React.useState(false);
    const dragRef = React.useRef<{ startX: number; startWidth: number } | null>(null);

    // Al cerrar, la orden deja de estar elegida y `children` llega vacío: se sigue mostrando la
    // última mientras el panel sale deslizándose, en vez de un panel en blanco.
    const [lastChildren, setLastChildren] = React.useState<React.ReactNode>(children);
    if (children && children !== lastChildren) setLastChildren(children);
    const content = children ?? lastChildren;

    React.useEffect(() => {
        try {
            const saved = Number(localStorage.getItem(STORAGE_KEY));
            if (saved >= MIN_WIDTH) setWidth(saved);
        } catch { /* sin storage: ancho por defecto */ }
    }, []);

    const maxWidth = Math.max(MIN_WIDTH, viewportWidth - BOARD_PEEK);
    const full = expanded || (viewportWidth > 0 && viewportWidth < FULL_BELOW);
    const appliedWidth = Math.min(Math.max(width ?? viewportWidth * DEFAULT_FRACTION, MIN_WIDTH), maxWidth);

    // Arrastre del borde con eventos de puntero: mouse, lápiz o dedo.
    const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        e.preventDefault();
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
        dragRef.current = { startX: e.clientX, startWidth: appliedWidth };
        setIsResizing(true);
    };
    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const drag = dragRef.current;
        if (!drag) return;
        const next = drag.startWidth + (drag.startX - e.clientX);
        setWidth(Math.min(Math.max(next, MIN_WIDTH), maxWidth));
    };
    const onPointerUp = () => {
        if (!dragRef.current) return;
        dragRef.current = null;
        setIsResizing(false);
        try { localStorage.setItem(STORAGE_KEY, String(Math.round(appliedWidth))); } catch { /* sin storage */ }
    };
    // Con el teclado: flechas para angostar o ensanchar de a 40px.
    const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const next = Math.min(Math.max(appliedWidth + (e.key === 'ArrowLeft' ? 40 : -40), MIN_WIDTH), maxWidth);
        setWidth(next);
        try { localStorage.setItem(STORAGE_KEY, String(Math.round(next))); } catch { /* sin storage */ }
    };

    return (
        <DialogPrimitive.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
            <SheetPortal>
                <SheetOverlay />
                <DialogPrimitive.Content
                    aria-describedby={undefined}
                    // Igual que el resto de los Sheet: un clic afuera (un aviso, el velo) no lo cierra.
                    onPointerDownOutside={(e) => e.preventDefault()}
                    onInteractOutside={(e) => e.preventDefault()}
                    className={cn(
                        'fixed inset-y-0 right-0 z-50 flex h-full flex-col bg-card shadow-2xl outline-none',
                        'data-[state=open]:animate-in data-[state=closed]:animate-out',
                        'data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right',
                        'data-[state=closed]:duration-200 data-[state=open]:duration-300',
                        // Solo el borde izquierdo, donde está el control del ancho: la tarjeta de
                        // adentro va sin marco, así no se cruzan esquinas redondeadas y rectas.
                        !full && 'border-l',
                        !isResizing && 'transition-[width] duration-200 ease-out',
                    )}
                    style={{ width: full ? '100vw' : appliedWidth, maxWidth: '100vw' }}
                >
                    <DialogPrimitive.Title className="sr-only">{label}</DialogPrimitive.Title>
                    {!full && (
                        <div
                            role="separator"
                            aria-orientation="vertical"
                            aria-label={t('resizeDetail')}
                            aria-valuemin={MIN_WIDTH}
                            aria-valuemax={maxWidth}
                            aria-valuenow={Math.round(appliedWidth)}
                            tabIndex={0}
                            onPointerDown={onPointerDown}
                            onPointerMove={onPointerMove}
                            onPointerUp={onPointerUp}
                            onPointerCancel={onPointerUp}
                            onKeyDown={onKeyDown}
                            title={t('resizeDetail')}
                            className="group absolute inset-y-0 left-0 z-10 flex w-3 -translate-x-1/2 cursor-col-resize touch-none items-center justify-center outline-none"
                        >
                            <div className={cn(
                                'h-12 w-1 rounded-full bg-border transition-colors',
                                'group-hover:bg-primary/50 group-focus-visible:bg-primary',
                                isResizing && 'bg-primary',
                            )} />
                        </div>
                    )}
                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{content}</div>
                </DialogPrimitive.Content>
            </SheetPortal>
        </DialogPrimitive.Root>
    );
}

export default BoardDetailDrawer;
