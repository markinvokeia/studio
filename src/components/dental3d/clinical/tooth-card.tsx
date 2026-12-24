'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, Focus, Info, ScanEye, X } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { useHelpScope } from '@/components/help/help-scope';
import { getToothKind, isUpperTooth, surfaceLetter } from '@/components/users/dental-record/odontogram-catalog';
import { listToothMarks } from '@/components/users/dental-record/odontogram-state';
import { StatusDot, useConditionLabel } from '@/components/users/dental-record/tooth-inspector';
import { composeHelpId } from '@/lib/help/help-id';
import { attachmentLevel, isReplaced, isToothAbsent, toothHistory } from '@/lib/dental3d/clinical';
import { depthColor } from '@/lib/dental3d/clinical-paint';
import { indexAt, isProbeable, type PerioSiteIndex } from '@/lib/perio/teeth';
import { cn, formatDisplayDate } from '@/lib/utils';

import type { Dental3dMeasurement } from '@/lib/dental3d/types';
import type { PerioSide, PerioTooth } from '@/lib/types';
import { MODULE_DOT, ON } from './view-bar';
import type { ClinicalView } from './use-clinical-view';

interface ToothCardProps {
  view: ClinicalView;
  fdi: number;
  measurements: Dental3dMeasurement[];
  /** El diente está en el 3D (se puede centrar y aislar) */
  inScene: boolean;
  onStep: (delta: 1 | -1) => void;
  onCenter: () => void;
  onSelect: (fdi: number) => void;
  /** Hallazgos sobre la imagen de este diente */
  imageFindings: React.ReactNode;
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="space-y-1.5 border-t px-3 py-2.5">
    <h3 className="text-xs font-semibold text-foreground">{title}</h3>
    {children}
  </section>
);

/** Todo lo que se sabe de un diente en un solo lugar, venga del módulo que venga. */
export function ToothCard({ view, fdi, measurements, inScene, onStep, onCenter, onSelect, imageFindings }: ToothCardProps) {
  const t = useTranslations('Dental3d.clinical.card');
  const tRecord = useTranslations('DentalRecord');
  const helpScope = useHelpScope();
  const label = useConditionLabel();
  const { state, perio, modules, record, asOf, setAsOf, isolate, setIsolate } = view;
  const marks = listToothMarks(String(fdi), state?.[String(fdi)]);
  const probed = perio.current?.teeth.find((x) => x.tooth === fdi);
  const kind = getToothKind(fdi);
  const quadrant = Math.floor(fdi / 10);
  const own = measurements.filter((m) => m.fdi === fdi || m.otherFdi === fdi);
  const history = React.useMemo(() => toothHistory(record, fdi), [record, fdi]);
  const notes = state?.[String(fdi)]?.notes;

  return (
    <aside className="flex min-h-0 flex-col overflow-hidden" aria-label={t('label', { fdi })} data-help-id={composeHelpId(helpScope, 'section', 'dental3d-tooth-card')}>
      <header className="flex items-start gap-2 px-3 py-2.5">
        <span className="text-3xl font-semibold leading-none tabular-nums">{fdi}</span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-medium">{kind ? tRecord(`toothNames.${kind}`) : tRecord('board.piece', { tooth: fdi })}</p>
          <p className="truncate text-xs text-muted-foreground">{tRecord(`inspector.position.q${quadrant}`)}</p>
        </div>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => view.selectTooth(null)} aria-label={t('close')} title={`${t('close')} (Esc)`}><X className="h-4 w-4" /></Button>
      </header>
      <div className="flex items-center gap-1 px-3 pb-2.5">
        <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => onStep(-1)} aria-label={t('previous')} title={`${t('previous')} (←)`}><ChevronLeft className="h-4 w-4" /></Button>
        <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => onStep(1)} aria-label={t('next')} title={`${t('next')} (→)`}><ChevronRight className="h-4 w-4" /></Button>
        <Button variant="outline" size="sm" className="ml-auto h-7 px-2 text-xs" disabled={!inScene} onClick={onCenter} title={inScene ? `${t('center')} (F)` : t('notInScene')}><Focus className="mr-1 h-3.5 w-3.5" />{t('center')}</Button>
        {view.clinical && (
          <Button variant="outline" size="sm" className={cn('h-7 px-2 text-xs', isolate && ON)} disabled={!inScene} aria-pressed={isolate} onClick={() => setIsolate(!isolate)} title={inScene ? t('isolateHint') : t('notInScene')}><ScanEye className="mr-1 h-3.5 w-3.5" />{t('isolate')}</Button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {inScene && isReplaced(state, perio.current, fdi) && (
          <p className="mx-3 mb-2.5 flex gap-1.5 rounded-md bg-amber-500/10 p-2 text-xs text-amber-800 dark:text-amber-300"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{t('replaced')}</p>
        )}

        {modules.odontogram.canView && (
          <Section title={t('odontogram')}>
            {marks.length === 0 ? <p className="text-xs text-muted-foreground">{record.odontograms.length ? t('noMarks') : t('noOdontogram')}</p> : (
              <ul className="space-y-1">
                {marks.map((m) => (
                  <li key={m.slot} className="flex items-baseline gap-2 text-xs">
                    <StatusDot status={m.status} className="translate-y-px" />
                    <span className="min-w-0 flex-1">{label(m.condition)}{m.surface && <span className="text-muted-foreground"> · {surfaceLetter(fdi, m.surface)}</span>}</span>
                    <span className="text-[11px] text-muted-foreground">{tRecord(`status.${m.status === 'done' ? 'done' : m.status}`)}</span>
                  </li>
                ))}
              </ul>
            )}
            {notes && <p className="whitespace-pre-wrap rounded-md bg-muted/60 p-2 text-xs">{notes}</p>}
          </Section>
        )}

        {modules.perio.canView && (
          <Section title={t('perio')}>
            {!perio.current ? <p className="text-xs text-muted-foreground">{t('noPerio')}</p>
              : !probed || !isProbeable(probed.status) ? <p className="text-xs text-muted-foreground">{isToothAbsent(state, fdi) || probed?.status === 'missing' ? t('absentPerio') : probed?.status === 'pontic' ? t('ponticPerio') : t('noPerio')}</p>
                : (
                  <>
                    <p className="text-[11px] text-muted-foreground">{t('probedOn', { date: formatDisplayDate(perio.current.date) })}</p>
                    <SitesTable tooth={probed} />
                  </>
                )}
          </Section>
        )}

        <Section title={t('image')}>{imageFindings}</Section>

        {own.length > 0 && (
          <Section title={t('root')}>
            <Measures items={own} fdi={fdi} onSelect={onSelect} />
          </Section>
        )}

        {history.length > 0 && (
          <Section title={t('history')}>
            <ol className="space-y-1.5">
              {history.map((e, i) => (
                <li key={`${e.date}-${e.module}-${i}`}>
                  <button type="button" onClick={() => setAsOf(asOf === e.date ? null : e.date)} aria-pressed={asOf === e.date} title={t('goToDate')}
                    className={cn('flex w-full gap-2 rounded-md px-1.5 py-1 text-left text-xs hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', asOf === e.date && 'bg-primary/10', asOf && e.date > asOf && 'opacity-50')}>
                    <span className={cn('mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full', MODULE_DOT[e.module])} />
                    <span className="min-w-0 flex-1">
                      <span className="tabular-nums text-muted-foreground">{formatDisplayDate(e.date)}</span>
                      {e.module === 'odontogram'
                        ? e.changes?.map((c, k) => (
                          <span key={k} className="block">{t(`change.${c.kind}`, { condition: label(c.mark.condition) + (c.mark.surface ? ` (${surfaceLetter(fdi, c.mark.surface)})` : ''), status: tRecord(`status.${c.mark.status}`) })}</span>
                        ))
                        : <span className="block">{e.depth == null ? t(`perioStatus.${e.status ?? 'missing'}`) : t('probed', { mm: e.depth, sites: e.bleeding ?? 0 })}
                          {e.delta ? <span className={cn('ml-1 font-medium', e.delta > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400')}>{e.delta > 0 ? `+${e.delta}` : `−${-e.delta}`} mm</span> : null}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </Section>
        )}
      </div>
    </aside>
  );
}

const SIDES: PerioSide[] = ['v', 'i'];

/** Los seis sitios como se ven en la boca: profundidad, margen y nivel de inserción. */
function SitesTable({ tooth }: { tooth: PerioTooth }) {
  const t = useTranslations('Dental3d.clinical.card');
  const tChart = useTranslations('PerioRecord.chart');
  const upper = isUpperTooth(tooth.tooth);
  const order = ([0, 1, 2] as PerioSiteIndex[]).map((p) => indexAt(tooth.tooth, p));
  const furcation = Object.entries(tooth.furcation).filter(([, grade]) => Number(grade) > 0);
  const fmt = (v: number | null | undefined) => (v == null ? '–' : v < 0 ? `−${-v}` : String(v));
  return (
    <>
      <table className="w-full table-fixed text-center text-xs tabular-nums">
        <thead className="text-[11px] text-muted-foreground">
          <tr><th className="w-9" />
            {SIDES.map((s) => <th key={s} colSpan={3} scope="colgroup" className="pb-0.5 font-medium">{tChart(s === 'v' ? 'sides.v' : upper ? 'sides.iUpper' : 'sides.iLower')}</th>)}</tr>
          <tr><th />{SIDES.flatMap((s) => order.map((i) => <th key={s + i} scope="col" className="font-normal" title={tChart(`sites.${i}`)}>{tChart(`sitesShort.${i}`)}</th>))}</tr>
        </thead>
        <tbody>
          {(['pd', 'gm', 'cal'] as const).map((row) => (
            <tr key={row}>
              <th scope="row" className="text-left text-[11px] font-medium text-muted-foreground" title={t(`rows.${row}`)}>{tChart(`rows.${row}`)}</th>
              {SIDES.flatMap((s) => order.map((i) => {
                const site = tooth.sites[s][i];
                const value = row === 'cal' ? attachmentLevel(site) : site[row];
                const deep = row === 'pd' && (site.pd ?? 0) >= 4;
                return <td key={s + i} className={cn('h-6', deep && 'font-semibold')} style={deep ? { color: depthColor(site.pd ?? 0) } : undefined}>{fmt(value)}</td>;
              }))}
            </tr>
          ))}
          <tr>
            <th scope="row" className="text-left text-[11px] font-medium text-muted-foreground">{tChart('rows.bop')}</th>
            {SIDES.flatMap((s) => order.map((i) => {
              const site = tooth.sites[s][i];
              const text = [site.bop && tChart('bop'), site.sup && tChart('sup')].filter(Boolean).join(' · ');
              return <td key={s + i} className="h-5" title={text || undefined}>
                <span role={text ? 'img' : undefined} aria-label={text || undefined} className={cn('inline-block h-2 w-2 rounded-full', site.bop ? 'bg-red-500' : 'bg-muted', site.sup && 'ring-2 ring-amber-400')} />
              </td>;
            }))}
          </tr>
        </tbody>
      </table>
      {(!!tooth.mobility || furcation.length > 0) && (
        <p className="flex flex-wrap gap-1.5 text-xs">
          {!!tooth.mobility && <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-amber-800 dark:text-amber-300">{t('mobility', { grade: tooth.mobility })}</span>}
          {furcation.map(([entry, grade]) => <span key={entry} className="rounded-full bg-amber-500/10 px-2 py-0.5 text-amber-800 dark:text-amber-300">{t('furcation', { entry: tChart(`furcation.${entry}`), grade: Number(grade) })}</span>)}
        </p>
      )}
      {tooth.note && <p className="whitespace-pre-wrap rounded-md bg-muted/60 p-2 text-xs">{tooth.note}</p>}
    </>
  );
}

const MEASURE_ORDER = ['root_length', 'root_root', 'collision', 'cortical_buccal', 'cortical_lingual', 'canal'];

/** Medidas de la raíz: de cada tipo, la más chica (la que manda) con su margen. */
function Measures({ items, fdi, onSelect }: { items: Dental3dMeasurement[]; fdi: number; onSelect: (fdi: number) => void }) {
  const t = useTranslations('Dental3d.clinical.card');
  const tSeg = useTranslations('Dental3d.segmentation');
  const rows = React.useMemo(() => {
    const best = new Map<string, Dental3dMeasurement>();
    for (const m of items) {
      const other = m.otherFdi ? (m.fdi === fdi ? m.otherFdi : m.fdi) : null;
      const key = `${m.kind}-${other ?? ''}`;
      const old = best.get(key);
      if (!old || m.valueMm < old.valueMm) best.set(key, m);
    }
    return [...best.values()].sort((a, b) => MEASURE_ORDER.indexOf(a.kind) - MEASURE_ORDER.indexOf(b.kind));
  }, [items, fdi]);
  return (
    <>
      <ul className="space-y-1 text-xs">
        {rows.map((m) => {
          const other = m.otherFdi ? (m.fdi === fdi ? m.otherFdi : m.fdi) : null;
          return (
            <li key={m.id} className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 text-muted-foreground">{tSeg(`kind.${m.kind}`)}{other && <button type="button" className="ml-1 font-medium text-foreground underline-offset-2 hover:underline" onClick={() => onSelect(other)}>{other}</button>}</span>
              <span className="tabular-nums" title={tSeg(`confidence.${m.confidence}`)}>{m.valueMm.toFixed(1)} ± {m.marginMm.toFixed(1)} mm</span>
              <span role="img" aria-label={tSeg(`confidence.${m.confidence}`)} className={cn('h-1.5 w-1.5 shrink-0 rounded-full', m.confidence === 'high' ? 'bg-emerald-500' : m.confidence === 'medium' ? 'bg-amber-500' : 'bg-red-500')} />
            </li>
          );
        })}
      </ul>
      <p className="text-[11px] text-muted-foreground">{t('estimates')}</p>
    </>
  );
}
