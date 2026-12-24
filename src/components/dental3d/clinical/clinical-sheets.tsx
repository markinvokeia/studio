'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { Smile } from 'lucide-react';

import { ResizableSheet } from '@/components/ui/resizable-sheet';
import { SheetTitle } from '@/components/ui/sheet';

import { AestheticSessionSheet } from '@/components/users/aesthetic-record/aesthetic-session-sheet';
import { DentalRecordViewer } from '@/components/users/dental-record/dental-record-viewer';
import { PerioSessionSheet } from '@/components/users/perio-record/perio-session-sheet';

import type { ClinicalModule } from '@/lib/dental3d/clinical';
import type { AestheticBodyFigure, OdontogramMarcacion } from '@/lib/types';
import type { ClinicalView } from './use-clinical-view';

export interface OpenSession {
  module: ClinicalModule;
  /** `null` empieza una sesión nueva */
  sessionId: string | null;
  /** Un hallazgo de la imagen que se pasa al odontograma: entra como propuesta, a confirmar en la hoja */
  prefill?: { marks: OdontogramMarcacion[]; notes: string };
}

interface ClinicalSheetsProps {
  view: ClinicalView;
  session: OpenSession | null;
  onClose: () => void;
  patientId: string;
  patientName?: string;
  patientSex?: AestheticBodyFigure | null;
}

/** Registrar y editar se hace en las mismas pantallas de la ficha del paciente: el visor no tiene un editor propio. */
export default function ClinicalSheets({ view, session, onClose, patientId, patientName, patientSex }: ClinicalSheetsProps) {
  const t = useTranslations('Dental3d.clinical');
  const [header, setHeader] = React.useState<HTMLDivElement | null>(null);
  const canRegister = session ? view.modules[session.module].canRegister : false;
  const onSaved = () => { if (session) void view.reload(session.module); };

  return (
    <>
      <ResizableSheet open={session?.module === 'odontogram'} onOpenChange={(open) => { if (!open) onClose(); }} defaultWidth={1240} minWidth={600} maxWidth={1800}
        storageKey={session?.sessionId ? 'odontogram-view-sheet-width' : 'odontogram-create-sheet-width'}>
        <div className="flex h-full flex-col">
          <div className="flex min-h-[57px] shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b py-2.5 pl-6 pr-24">
            <SheetTitle className="flex flex-1 items-center gap-2 text-base font-semibold"><Smile className="h-4 w-4 shrink-0 text-primary" />{t(session?.sessionId ? 'modules.odontogram' : 'sheet.newOdontogram')}</SheetTitle>
            <div ref={setHeader} className="flex items-center" />
          </div>
          <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
            {session?.module === 'odontogram' && (
              <DentalRecordViewer key={session.sessionId ?? 'new'} patientId={patientId} patientName={patientName} createMode={!session.sessionId}
                initialSessionId={session.sessionId ?? undefined} blockNewSession={!canRegister} headerActionsTarget={header}
                autoStartMarcaciones={session.prefill?.marks} autoStartNotes={session.prefill?.notes}
                onSessionSaved={() => { onSaved(); onClose(); }} onCancelCreate={onClose} />
            )}
          </div>
        </div>
      </ResizableSheet>
      <PerioSessionSheet open={session?.module === 'perio'} onOpenChange={(open) => { if (!open) onClose(); }} patientId={patientId} patientName={patientName}
        examId={session?.module === 'perio' ? session.sessionId : null} readOnly={!canRegister} compareWithId={view.compared?.id} onChanged={onSaved} />
      <AestheticSessionSheet open={session?.module === 'aesthetic'} onOpenChange={(open) => { if (!open) onClose(); }} patientId={patientId} patientName={patientName} patientSex={patientSex}
        sessionId={session?.module === 'aesthetic' ? session.sessionId : null} readOnly={!canRegister} onChanged={onSaved} />
    </>
  );
}
