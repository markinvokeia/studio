'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useTranslations } from 'next-intl';

import { Dental3dViewer } from './dental3d-viewer';

import type { AestheticBodyFigure } from '@/lib/types';

const HASH = '#visor-3d';

interface Dental3dViewerDialogProps {
  patientId: string;
  studyIds: string[] | null;
  onClose: () => void;
  patientName?: string;
  patientSex?: AestheticBodyFigure | null;
  readOnly?: boolean;
}

/**
 * El visor a pantalla completa, encima de la vista que lo abrió (ficha del paciente o panel de detalle).
 * Es un diálogo propio: si se abre desde otro diálogo (el detalle del paciente), pasa a ser la capa activa
 * y el de abajo queda montado tal cual. Al abrir suma una entrada al historial, así «atrás» del navegador
 * cierra el visor y vuelve a la vista de origen en vez de salir de ella.
 */
export function Dental3dViewerDialog({ patientId, studyIds, onClose, patientName, patientSex, readOnly }: Dental3dViewerDialogProps) {
  const t = useTranslations('Dental3d.viewer');
  const open = studyIds !== null;
  const pushed = React.useRef(false);

  React.useEffect(() => {
    if (!open) return;
    if (window.location.hash !== HASH) {
      window.history.pushState(window.history.state, '', HASH);
      pushed.current = true;
    }
    const onPop = () => {
      if (window.location.hash !== HASH) {
        pushed.current = false;
        onClose();
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [open, onClose]);

  const close = React.useCallback(() => {
    if (pushed.current) {
      window.history.back(); // el popstate cierra el visor
    } else {
      onClose();
    }
  }, [onClose]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => { if (!next) close(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          className="fixed inset-0 z-50 flex flex-col bg-background outline-none"
          // Escape no cierra: en el visor se usa el teclado (cortes, selectores) y cerrar por error pierde el trabajo.
          onEscapeKeyDown={(e) => e.preventDefault()}
          aria-describedby={undefined}
        >
          <DialogPrimitive.Title className="sr-only">{t('title')}</DialogPrimitive.Title>
          {open && <Dental3dViewer patientId={patientId} studyIds={studyIds} onBack={close} autoFullscreen patientName={patientName} patientSex={patientSex} readOnly={readOnly} />}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
