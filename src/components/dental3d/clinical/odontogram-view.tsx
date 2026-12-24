'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { useHelpScope } from '@/components/help/help-scope';
import { isTemporalTooth } from '@/components/users/dental-record/odontogram-catalog';
import { OdontogramArch } from '@/components/users/dental-record/odontogram-arch';
import { OdontogramChart } from '@/components/users/dental-record/odontogram-chart';
import { listToothMarks } from '@/components/users/dental-record/odontogram-state';
import { StatusDot, STATUS_ORDER } from '@/components/users/dental-record/tooth-inspector';
import { composeHelpId } from '@/lib/help/help-id';
import { cn } from '@/lib/utils';

import { ChartFrame } from './chart-frame';
import { FindingsList } from './findings-list';
import { ModulePanel, SceneLayers } from './module-panel';
import type { ClinicalView } from './use-clinical-view';

const EMPTY = {};

export function OdontogramPanel({ view, onSelect, onOpen, imageFindings }: { view: ClinicalView; onSelect: (fdi: number) => void; onOpen: (id: string | null) => void; imageFindings: React.ReactNode }) {
  const t = useTranslations('Dental3d.clinical.odontogram');
  const tStatus = useTranslations('DentalRecord.status');
  const helpScope = useHelpScope();
  const { record, state, statuses, setStatuses } = view;
  const counts = React.useMemo(() => {
    const out = { indicated: 0, existing: 0, done: 0 };
    for (const [id, tooth] of Object.entries(state ?? {})) for (const m of listToothMarks(id, tooth)) out[m.status] += 1;
    return out;
  }, [state]);
  return (
    <ModulePanel view={view} module="odontogram" onOpen={onOpen} sessions={record.odontograms.map((s) => ({ id: s.id, date: s.date, title: s.description, doctorName: s.doctorName }))}>
      <section className="space-y-1.5" data-help-id={composeHelpId(helpScope, 'section', 'dental3d-odontogram-status')}>
        <h2 className="text-xs font-semibold">{t('show')}</h2>
        <div className="flex flex-wrap gap-1.5">
          {STATUS_ORDER.map((s) => (
            <button key={s} type="button" aria-pressed={statuses[s]} onClick={() => setStatuses((v) => ({ ...v, [s]: !v[s] }))}
              className={cn('flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', !statuses[s] && 'border-dashed text-muted-foreground line-through')}>
              <StatusDot status={s} className={cn('h-2 w-2', !statuses[s] && 'opacity-30')} />{tStatus(s)}<b className="font-semibold tabular-nums">{counts[s]}</b>
            </button>
          ))}
        </div>
      </section>
      <FindingsList findings={view.findings} tooth={view.tooth} onSelect={onSelect} />
      <div className="border-t pt-3">{imageFindings}</div>
      <SceneLayers view={view} />
    </ModulePanel>
  );
}

/** El mismo odontograma de la ficha, de solo lectura; en un recuadro angosto usa la vista por arcadas. */
export function OdontogramPane({ view, onSelect }: { view: ClinicalView; onSelect: (fdi: number) => void }) {
  const t = useTranslations('Dental3d.clinical.odontogram');
  const state = view.state ?? EMPTY;
  const temporal = Object.keys(state).some((id) => isTemporalTooth(Number(id)));
  const shared = {
    state, dentition: temporal ? 'mixed' as const : 'permanent' as const,
    selectedTeeth: view.tooth ? [view.tooth] : [], hiddenStatuses: STATUS_ORDER.filter((s) => !view.statuses[s]),
    onToothClick: (fdi: number) => onSelect(fdi), onSurfaceClick: (fdi: number) => onSelect(fdi),
  };
  return (
    <ChartFrame options={[{ id: 'fdi', label: t('fdi'), minWidth: 640 }, { id: 'arch', label: t('arch'), minWidth: 0 }]}>
      {(mode, narrow) => (mode === 'fdi' ? <OdontogramChart {...shared} /> : <OdontogramArch {...shared} stacked={narrow} />)}
    </ChartFrame>
  );
}
