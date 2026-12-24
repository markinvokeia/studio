'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { isTemporalTooth } from '@/components/users/dental-record/odontogram-catalog';
import { OdontogramArch } from '@/components/users/dental-record/odontogram-arch';
import { OdontogramChart } from '@/components/users/dental-record/odontogram-chart';
import { STATUS_ORDER } from '@/components/users/dental-record/tooth-inspector';
import { onlyReasons } from '@/lib/dental3d/clinical';

import { ChartFrame } from './chart-frame';
import { FindingsList } from './findings-list';
import { ModulePanel } from './module-panel';
import type { ClinicalView } from './use-clinical-view';

const EMPTY = {};

/** Qué sesión es y qué quedó por hacer. */
export function OdontogramPanel({ view, onSelect, onOpen }: { view: ClinicalView; onSelect: (fdi: number) => void; onOpen: (id: string | null) => void }) {
  const t = useTranslations('Dental3d.clinical.odontogram');
  const { record, findings } = view;
  const own = React.useMemo(() => onlyReasons(findings, ['mark', 'image']), [findings]);
  return (
    <ModulePanel view={view} module="odontogram" onOpen={onOpen} sessions={record.odontograms.map((s) => ({ id: s.id, date: s.date, title: s.description, doctorName: s.doctorName }))}>
      <div className="border-t pt-4"><FindingsList findings={own} tooth={view.tooth} onSelect={onSelect} title={t('todo')} /></div>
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
