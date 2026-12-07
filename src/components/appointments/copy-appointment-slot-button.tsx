'use client';

import * as React from 'react';
import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { useToast } from '@/hooks/use-toast';
import { getAppointmentSlotParts } from '@/lib/appointment-slot-text';
import { cn } from '@/lib/utils';

import type { Appointment } from '@/lib/types';

/** Cuánto queda el tilde verde después de copiar. */
const COPIED_FEEDBACK_MS = 1600;

/**
 * Copia texto al portapapeles. `navigator.clipboard` sólo existe en contextos
 * seguros (https o localhost): abriendo la app por la IP de la red local no está,
 * así que se cae al `execCommand('copy')` de un textarea temporal.
 */
async function copyText(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  try {
    textarea.select();
    if (!document.execCommand('copy')) throw new Error('copy failed');
  } finally {
    document.body.removeChild(textarea);
  }
}

/**
 * Texto "miércoles 09/12/2026 17:30 en Lagomar" de una cita y la acción de copiarlo.
 * `text` es `''` si la cita no trae fecha/hora de inicio.
 */
export function useCopyAppointmentSlot(appointment: Appointment | null | undefined, sedeName: string | undefined, locale: string) {
  const t = useTranslations('AppointmentsPage.copySlot');
  const { toast } = useToast();
  const [copied, setCopied] = React.useState(false);
  const resetTimer = React.useRef<number | undefined>(undefined);

  React.useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  const parts = appointment ? getAppointmentSlotParts(appointment, locale) : null;
  const sede = sedeName?.trim();
  const text = !parts ? '' : sede ? t('text', { ...parts, sede }) : t('textNoSede', { ...parts });

  const copy = React.useCallback(async () => {
    if (!text) return;
    try {
      await copyText(text);
      setCopied(true);
      window.clearTimeout(resetTimer.current);
      resetTimer.current = window.setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
      toast({ title: t('copied'), description: text });
    } catch {
      toast({ variant: 'destructive', title: t('error') });
    }
  }, [text, t, toast]);

  return { text, copied, copy, label: t('button') };
}

interface CopyAppointmentSlotButtonProps {
  appointment: Appointment;
  /** Sede de la cita (ver `resolveAppointmentSedeName`); sin ella se copia sólo día y hora. */
  sedeName?: string;
  locale: string;
  className?: string;
  'data-help-id'?: string;
}

/** Botón chico que copia "miércoles 09/12/2026 17:30 en Lagomar" de una cita. */
export function CopyAppointmentSlotButton({
  appointment,
  sedeName,
  locale,
  className,
  'data-help-id': helpId,
}: CopyAppointmentSlotButtonProps) {
  const { text, copied, copy, label } = useCopyAppointmentSlot(appointment, sedeName, locale);
  if (!text) return null;

  const Icon = copied ? Check : Copy;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn('h-7 w-7', className)}
      data-help-id={helpId}
      aria-label={label}
      title={`${label}: ${text}`}
      onClick={copy}
    >
      <Icon className={cn('h-3.5 w-3.5', copied && 'text-emerald-600 dark:text-emerald-400')} />
    </Button>
  );
}
