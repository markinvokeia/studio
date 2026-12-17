'use client';

import * as React from 'react';

import { labSpecPairs } from '@/lib/lab-requests';
import { cn } from '@/lib/utils';

/**
 * Piezas de los detalles del laboratorio (solicitud y orden de trabajo). Las columnas dependen del
 * ancho del panel: quien las use tiene que ser un contenedor (`container-type: inline-size`).
 */

/** Datos en columnas, con el nombre arriba y el valor abajo. */
export function LabFields({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <dl className={cn('grid grid-cols-2 gap-x-4 gap-y-3 text-sm [@container_(min-width:40rem)]:grid-cols-3 [@container_(min-width:56rem)]:grid-cols-4', className)}>
      {children}
    </dl>
  );
}

export function LabField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

/** Las especificaciones guardadas, una por dato, y las piezas. Va dentro de `LabFields`. */
export function LabSpecFields({ specifications, teeth, teethLabel }: { specifications: string | null; teeth: string[]; teethLabel: string }) {
  return (
    <>
      {labSpecPairs(specifications).map((spec, i) => <LabField key={`${spec.label}-${i}`} label={spec.label}>{spec.value}</LabField>)}
      {teeth.length > 0 && <LabField label={teethLabel}>{teeth.join(', ')}</LabField>}
    </>
  );
}

/** Texto libre: indicaciones o notas. */
export function LabNote({ label, text }: { label: string; text: string }) {
  return (
    <div className="rounded-lg bg-muted/40 px-3 py-2 text-sm">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="whitespace-pre-wrap break-words">{text}</p>
    </div>
  );
}
