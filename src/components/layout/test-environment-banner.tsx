'use client';

import { FlaskConical } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { getTestEnvironmentIndicator } from '@/lib/runtime-config';

/**
 * Franja fija que identifica un ambiente de pruebas (test, QA, staging) para no confundirlo con producción.
 * La decisión vive en `getTestEnvironmentIndicator()`: en producción, o con config ausente/desconocida,
 * no se renderiza nada.
 */
export function TestEnvironmentBanner() {
  const t = useTranslations('TestEnvironment');
  if (!getTestEnvironmentIndicator()) return null;

  return (
    <div
      role="status"
      // Desde sm el contenedor tiene padding-top (pt-4 / pt-6): el margen negativo lo cancela y la franja
      // crece esa misma altura, así arranca en el borde superior y termina donde empieza el contenido.
      // En móvil queda debajo de la barra fija de arriba (pt-12), con su altura base.
      className="print:hidden flex-none w-full h-6 sm:h-10 lg:h-12 sm:-mt-4 lg:-mt-6 px-4 flex items-center justify-center gap-2 bg-yellow-400 border-b border-yellow-500 text-yellow-950 text-[11px] font-bold uppercase tracking-wide leading-none select-none"
    >
      <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span className="truncate">
        {t('banner')}
        <span className="hidden sm:inline font-semibold normal-case opacity-90"> — {t('purpose')}</span>
      </span>
    </div>
  );
}
