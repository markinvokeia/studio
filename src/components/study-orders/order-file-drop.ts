'use client';

import * as React from 'react';

/** Arrastrar y pegar archivos de una orden: lo comparten "Importar orden" y el formulario. */

/** Los archivos de un arrastre o de un pegado (los textos y enlaces se ignoran). */
export function filesOf(data: DataTransfer | null): File[] {
    return data ? Array.from(data.files ?? []) : [];
}

/** Hay archivos en lo que se está arrastrando (un texto seleccionado no enciende los recuadros). */
export const isFileDrag = (e: React.DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');

/**
 * Cuenta entradas y salidas del arrastre: `dragleave` salta también al pasar sobre un hijo, y con un
 * booleano el recuadro parpadea.
 */
export function useDragCounter(onDrop: (files: File[]) => void, disabled: boolean) {
    const depth = React.useRef(0);
    const [active, setActive] = React.useState(false);
    const handlers = {
        onDragEnter: (e: React.DragEvent) => {
            if (!isFileDrag(e)) return;
            e.preventDefault();
            e.stopPropagation();
            depth.current += 1;
            if (!disabled) setActive(true);
        },
        onDragOver: (e: React.DragEvent) => {
            if (!isFileDrag(e)) return;
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = disabled ? 'none' : 'copy';
        },
        onDragLeave: (e: React.DragEvent) => {
            if (!isFileDrag(e)) return;
            e.stopPropagation();
            depth.current = Math.max(0, depth.current - 1);
            if (depth.current === 0) setActive(false);
        },
        onDrop: (e: React.DragEvent) => {
            // Siempre se frena: si no, el navegador abre el archivo en la pestaña y se pierde todo.
            e.preventDefault();
            e.stopPropagation();
            depth.current = 0;
            setActive(false);
            const files = filesOf(e.dataTransfer);
            if (!disabled && files.length > 0) onDrop(files);
        },
    };
    return { active, handlers };
}
