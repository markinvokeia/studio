'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

import { useHelpScope } from '@/components/help/help-scope';
import { PerioArch } from '@/components/users/perio-record/perio-arch';
import { diagnosisPhrase } from '@/components/users/perio-record/perio-diagnosis-step';
import { PerioMap } from '@/components/users/perio-record/perio-map';
import { PerioStatusChip } from '@/components/users/perio-record/perio-timeline';
import { composeHelpId } from '@/lib/help/help-id';
import { probedExams } from '@/lib/dental3d/clinical';
import { DEPTH_HEX } from '@/lib/dental3d/clinical-paint';
import { type SiteChange, significantChanges, siteChanges } from '@/lib/perio/compare';
import { isUpperPerio } from '@/lib/perio/teeth';
import { cn, formatDisplayDate } from '@/lib/utils';

import type { PerioStats } from '@/lib/types';
import { ChartFrame } from './chart-frame';
import { FindingsList } from './findings-list';
import { ModulePanel, SceneLayers } from './module-panel';
import type { ClinicalView } from './use-clinical-view';

const NONE = 'none';
const LAYERS = ['probes', 'bleeding', 'suppuration'] as const;
const ARCHES = ['U', 'L'] as const;

export function PerioPanel({ view, onSelect, onOpen, imageFindings }: { view: ClinicalView; onSelect: (fdi: number) => void; onOpen: (id: string | null) => void; imageFindings: React.ReactNode }) {
  const t = useTranslations('Dental3d.clinical.perio');
  const tRecord = useTranslations('PerioRecord');
  const helpScope = useHelpScope();
  const { record, perio, compared, setCompareId, asOf, perioLayers, setPerioLayers } = view;
  const exams = React.useMemo(() => probedExams(record.perio), [record.perio]);
  const exam = perio.current;
  // El cribado no se dibuja (no tiene sitios), pero hay que poder abrirlo
  const screening = record.perio.findLast((e) => e.examType === 'screening' && e.status !== 'void' && (!asOf || e.date <= asOf));
  const earlier = exams.filter((e) => exam && e.date < exam.date);
  const reference = compared ?? perio.previous;

  return (
    <>
      <ModulePanel view={view} module="perio" onOpen={onOpen}
        sessions={exams.map((e) => ({ id: e.id, date: e.date, title: e.title || tRecord(`examTypes.${e.examType}`), doctorName: e.doctorName }))}
        chip={exam && <span className="mt-1 inline-flex"><PerioStatusChip status={exam.status} completeness={exam.completeness} /></span>}>
        {exam && (
          <>
            {exam.stats && <Stats now={exam.stats} before={reference?.stats ?? null} beforeDate={reference?.date} />}
            {exam.diagnosis?.confirmedAt && <p className="text-xs"><span className="text-muted-foreground">{tRecord('timeline.diagnosis')}: </span>{diagnosisPhrase(exam.diagnosis, tRecord)}</p>}
            {earlier.length > 0 && (
              <section className="space-y-1.5" data-help-id={composeHelpId(helpScope, 'section', 'dental3d-perio-compare')}>
                <Label className="text-xs font-semibold">{t('compare')}</Label>
                <Select value={compared?.id ?? NONE} onValueChange={(v) => setCompareId(v === NONE ? null : v)}>
                  <SelectTrigger className="h-8 text-xs" aria-label={t('compare')} data-help-id={composeHelpId(helpScope, 'field', 'dental3d-perio-compare')}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE} className="text-xs">{t('noCompare')}</SelectItem>
                    {[...earlier].reverse().map((e) => <SelectItem key={e.id} value={e.id} className="text-xs">{formatDisplayDate(e.date)} · {tRecord(`examTypes.${e.examType}`)}</SelectItem>)}
                  </SelectContent>
                </Select>
                {compared && <Changes changes={siteChanges(exam.teeth, compared.teeth)} onSelect={onSelect} />}
              </section>
            )}
          </>
        )}
        <FindingsList findings={view.findings} tooth={view.tooth} onSelect={onSelect} />
      <div className="border-t pt-3">{imageFindings}</div>
        <section className="space-y-2 border-t pt-3">
          <h2 className="text-xs font-semibold">{t('layers')}</h2>
          {LAYERS.map((k) => (
            <Label key={k} className="flex cursor-pointer items-center justify-between text-xs font-normal">
              {t(`layer.${k}`)}<Switch checked={perioLayers[k]} onCheckedChange={(v) => setPerioLayers((l) => ({ ...l, [k]: v }))} />
            </Label>
          ))}
          <Legend comparing={!!compared} />
        </section>
        <SceneLayers view={view} />
      </ModulePanel>
      {screening && (
        <button type="button" onClick={() => onOpen(screening.id)} className="w-full rounded-md border border-dashed px-2.5 py-2 text-left text-xs text-muted-foreground hover:border-primary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {t('screening', { date: formatDisplayDate(screening.date) })}
        </button>
      )}
    </>
  );
}

/** Los índices que se miran primero, con su cambio desde el examen de referencia. */
function Stats({ now, before, beforeDate }: { now: PerioStats; before: PerioStats | null; beforeDate?: string }) {
  const t = useTranslations('Dental3d.clinical.perio');
  const items = [
    { key: 'bop', value: now.bopPct, old: before?.bopPct, unit: '%' }, { key: 'plaque', value: now.plaquePct, old: before?.plaquePct, unit: '%' },
    { key: 'pockets', value: now.n5, old: before?.n5, unit: '' }, { key: 'deep', value: now.n6, old: before?.n6, unit: '' },
  ];
  return (
    <div className="space-y-1">
      <dl className="grid grid-cols-2 gap-1.5">
        {items.map((x) => {
          const delta = x.old == null ? null : Math.round(x.value - x.old);
          return (
            <div key={x.key} className="rounded-md border px-2 py-1.5">
              <dt className="truncate text-[11px] text-muted-foreground" title={t(`stat.${x.key}`)}>{t(`stat.${x.key}`)}</dt>
              <dd className="flex items-baseline gap-1.5 text-base font-semibold tabular-nums">{Math.round(x.value)}{x.unit}
                {!!delta && <span className={cn('text-xs font-medium', delta > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400')}>{delta > 0 ? `+${delta}` : `−${-delta}`}</span>}
              </dd>
            </div>
          );
        })}
      </dl>
      {beforeDate && <p className="text-[11px] text-muted-foreground">{t('since', { date: formatDisplayDate(beforeDate) })}</p>}
    </div>
  );
}

function Changes({ changes, onSelect }: { changes: SiteChange[]; onSelect: (fdi: number) => void }) {
  const t = useTranslations('Dental3d.clinical.perio');
  const { worse, better } = significantChanges(changes);
  const group = (list: SiteChange[], key: 'worse' | 'better') => {
    const teeth = [...new Set(list.map((c) => c.tooth))];
    return (
      <div className="space-y-1">
        <p className={cn('text-xs font-medium', key === 'worse' ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400')}>{t(key, { count: list.length })}</p>
        {teeth.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {teeth.map((fdi) => <button key={fdi} type="button" onClick={() => onSelect(fdi)} className="h-6 min-w-8 rounded border px-1 text-xs tabular-nums hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{fdi}</button>)}
          </div>
        )}
      </div>
    );
  };
  return <div className="space-y-2">{group(worse, 'worse')}{group(better, 'better')}<p className="text-[11px] text-muted-foreground">{t('changeNote')}</p></div>;
}

function Legend({ comparing }: { comparing: boolean }) {
  const t = useTranslations('Dental3d.clinical.perio.legend');
  const items = comparing
    ? [['better', '#16A34A'], ['worse', DEPTH_HEX.s6]] as const
    : [['ok', DEPTH_HEX.ok], ['s4', DEPTH_HEX.s4], ['s5', DEPTH_HEX.s5], ['s6', DEPTH_HEX.s6]] as const;
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
      {items.map(([key, color]) => <li key={key} className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: color }} />{t(key)}</li>)}
    </ul>
  );
}

/** El mismo periodontograma de la ficha, de solo lectura; al comparar, cada sitio se colorea por su cambio. */
export function PerioPane({ view, onSelect }: { view: ClinicalView; onSelect: (fdi: number) => void }) {
  const t = useTranslations('Dental3d.clinical.perio');
  const { perio, compared, tooth } = view;
  const teeth = perio.current?.teeth;
  const compare = React.useMemo(() => (compared ? { base: compared.teeth, mode: 'diff' as const } : null), [compared]);
  const inner = React.useRef<HTMLDivElement>(null);
  // El elegido desde otro lado puede estar en la otra arcada, fuera del recuadro
  React.useEffect(() => {
    if (tooth) inner.current?.querySelector(`[data-arch="${isUpperPerio(tooth) ? 'U' : 'L'}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [tooth]);
  if (!teeth) return <div className="grid h-full place-items-center bg-background p-6 text-center text-xs text-muted-foreground">{t('noProbing')}</div>;
  return (
    <ChartFrame options={[{ id: 'curves', label: t('curves'), minWidth: 860 }, { id: 'map', label: t('map'), minWidth: 0 }]}>
      {(mode, narrow) => (
        <div ref={inner} className={cn('mx-auto w-full', mode === 'curves' ? 'flex min-w-[760px] max-w-[1160px] flex-col gap-3' : cn('grid gap-3', narrow ? 'grid-cols-1' : 'grid-cols-2'))}>
          {ARCHES.map((a) => (
            <div key={a} data-arch={a}>
              {mode === 'curves'
                ? <PerioArch arch={a} teeth={teeth} compare={compare} selectedTooth={tooth} onToothClick={onSelect} />
                : <PerioMap arch={a} teeth={teeth} base={compared?.teeth} selectedTooth={tooth} onToothClick={onSelect} />}
            </div>
          ))}
        </div>
      )}
    </ChartFrame>
  );
}
