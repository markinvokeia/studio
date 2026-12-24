'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Info, Plus, ScanEye } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { useHelpScope } from '@/components/help/help-scope';
import { isUpperTooth, surfaceLetter } from '@/components/users/dental-record/odontogram-catalog';
import { listToothMarks } from '@/components/users/dental-record/odontogram-state';
import { StatusDot, STATUS_ORDER, useConditionLabel } from '@/components/users/dental-record/tooth-inspector';
import { composeHelpId } from '@/lib/help/help-id';
import { attachmentLevel, isReplaced, isToothAbsent, maxDepth, toothHistory } from '@/lib/dental3d/clinical';
import { depthColor } from '@/lib/dental3d/clinical-paint';
import { indexAt, isProbeable, type PerioSiteIndex } from '@/lib/perio/teeth';
import { cn, formatDisplayDate } from '@/lib/utils';

import type { Dental3dMeasurement } from '@/lib/dental3d/types';
import type { PerioSide, PerioTooth } from '@/lib/types';
import { SEVERITY_DOT, useReasonLabel, useToothName } from './findings-list';
import { MODULE_DOT, ON } from './styles';
import type { ClinicalView } from './use-clinical-view';

interface ToothCardProps {
  view: ClinicalView;
  fdi: number;
  measurements: Dental3dMeasurement[];
  /** El diente está en el 3D y se está viendo */
  inScene: boolean;
  onStep: (delta: 1 | -1) => void;
  onSelect: (fdi: number) => void;
  onClose: () => void;
  /** Hay una imagen a la vista y este diente no está en ella */
  notInImage: boolean;
  /** Empezar una sesión nueva en este registro; sin permiso no se ofrece */
  onRegister?: () => void;
  /** Marcas sobre la imagen de este diente */
  imageFindings: React.ReactNode;
}

const FIRST_REASONS = 4;

/** Un bloque plegado que ya dice lo principal en su título: se abre solo para ver el detalle. */
function Fold({ title, value, open, children }: { title: string; value: React.ReactNode; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group border-t">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span className="font-medium">{title}</span>
        <span className="ml-auto text-right text-xs text-muted-foreground">{value}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-2 px-4 pb-4">{children}</div>
    </details>
  );
}

/** Todo lo que se sabe de un diente, venga del registro que venga: primero qué le pasa y qué hacer; el detalle, plegado. */
export function ToothCard({ view, fdi, measurements, inScene, onStep, onSelect, onClose, notInImage, onRegister, imageFindings }: ToothCardProps) {
  const t = useTranslations('Dental3d.clinical.card');
  const tFindings = useTranslations('Dental3d.clinical.findings');
  const tRecord = useTranslations('DentalRecord');
  const helpScope = useHelpScope();
  const label = useConditionLabel();
  const reason = useReasonLabel();
  const name = useToothName();
  const { state, perio, modules, record, asOf, setAsOf, isolate, setIsolate, module } = view;
  const [allReasons, setAllReasons] = React.useState(false);
  React.useEffect(() => setAllReasons(false), [fdi]);
  const finding = view.findings.find((f) => f.fdi === fdi);
  const marks = listToothMarks(String(fdi), state?.[String(fdi)]);
  const probed = perio.current?.teeth.find((x) => x.tooth === fdi);
  const depth = maxDepth(probed);
  const own = measurements.filter((m) => m.fdi === fdi || m.otherFdi === fdi);
  const history = React.useMemo(() => toothHistory(record, fdi), [record, fdi]);
  const notes = state?.[String(fdi)]?.notes;
  const onImage = view.imageFindings.filter((f) => f.fdi === fdi && f.status !== 'rejected').length;
  const absent = isToothAbsent(state, fdi) || probed?.status === 'missing';
  const replaced = isReplaced(state, perio.current, fdi);
  const reasons = finding ? (allReasons ? finding.reasons : finding.reasons.slice(0, FIRST_REASONS)) : [];

  return (
    <aside className="flex min-h-0 flex-1 flex-col overflow-hidden" aria-label={t('label', { fdi })} data-help-id={composeHelpId(helpScope, 'section', 'dental3d-tooth-card')}>
      <div className="flex items-center gap-1 border-b px-2 py-1.5">
        <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={onClose} title={`${t('back')} (Esc)`}><ArrowLeft className="mr-1.5 h-3.5 w-3.5" />{t('back')}</Button>
        <Button variant="ghost" size="icon" className="ml-auto h-8 w-8" onClick={() => onStep(-1)} aria-label={t('previous')} title={`${t('previous')} (←)`}><ChevronLeft className="h-4 w-4" /></Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onStep(1)} aria-label={t('next')} title={`${t('next')} (→)`}><ChevronRight className="h-4 w-4" /></Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <header className="flex items-center gap-3 px-4 pt-4">
          <span className={cn('grid h-12 w-12 shrink-0 place-items-center rounded-full text-lg font-semibold tabular-nums', !finding ? 'bg-muted' : finding.severity === 'high' ? 'bg-red-600 text-white' : 'bg-amber-500/20 text-amber-900 dark:text-amber-200')}>{fdi}</span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold leading-snug">{name(fdi)}</h2>
            <p className="text-xs text-muted-foreground">{absent ? t('absent') : replaced ? t('replacedShort') : finding ? tFindings(finding.severity) : t('clear')}</p>
          </div>
        </header>

        <div className="space-y-3 px-4 py-4">
          {finding && (
            <ul className="space-y-1.5">
              {reasons.map((r, i) => <li key={i} className="flex gap-2 text-sm leading-snug"><span className={cn('mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full', SEVERITY_DOT[finding.severity])} aria-hidden />{reason(fdi, r)}</li>)}
              {finding.reasons.length > FIRST_REASONS && (
                <li><button type="button" className="pl-3.5 text-xs font-medium text-primary underline-offset-2 hover:underline" onClick={() => setAllReasons((v) => !v)}>{allReasons ? tFindings('less') : tFindings('more', { count: finding.reasons.length - FIRST_REASONS })}</button></li>
              )}
            </ul>
          )}
          {notes && <p className="whitespace-pre-wrap rounded-md bg-muted/60 px-3 py-2 text-sm">{notes}</p>}
          {notInImage && !replaced && <p className="flex gap-1.5 rounded-md bg-muted p-2 text-xs text-muted-foreground"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{t('notInImage')}</p>}
          {inScene && replaced && <p className="flex gap-1.5 rounded-md bg-amber-500/10 p-2 text-xs text-amber-900 dark:text-amber-200"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{t('replaced')}</p>}
          <div className="flex flex-wrap gap-2">
            {onRegister && <Button size="sm" className="h-9 flex-1" onClick={onRegister} data-help-id={composeHelpId(helpScope, 'btn', 'dental3d-register-tooth')}><Plus className="mr-1.5 h-4 w-4" />{t(module === 'perio' ? 'registerPerio' : 'register')}</Button>}
            {inScene && view.look !== 'open' && !view.technical && <Button variant="outline" size="sm" className={cn('h-9', isolate && ON)} aria-pressed={isolate} onClick={() => setIsolate(!isolate)} title={t('isolateHint')}><ScanEye className="mr-1.5 h-4 w-4" />{t('isolate')}</Button>}
          </div>
        </div>

        {modules.odontogram.canView && (
          <Fold key={`marks-${module}`} title={t('odontogram')} open={module === 'odontogram'} value={marks.length ? t('records', { count: marks.length }) : t('nothing')}>
            {marks.length === 0 ? <p className="text-xs text-muted-foreground">{record.odontograms.length ? t('noMarks') : t('noOdontogram')}</p> : STATUS_ORDER.map((status) => {
              const list = marks.filter((m) => m.status === status);
              return list.length > 0 && (
                <div key={status}>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><StatusDot status={status} className="h-2 w-2" />{tRecord(`status.${status}`)}</p>
                  <ul className="mt-0.5 space-y-0.5 pl-3.5 text-sm">{list.map((m) => <li key={m.slot}>{label(m.condition)}{m.surface && <span className="text-muted-foreground"> · {surfaceLetter(fdi, m.surface)}</span>}</li>)}</ul>
                </div>
              );
            })}
          </Fold>
        )}

        {modules.perio.canView && (
          <Fold key={`perio-${module}`} title={t('perio')} open={module === 'perio'} value={depth != null ? <b className="font-semibold" style={depth >= 4 ? { color: depthColor(depth) } : undefined}>{t('upTo', { mm: depth })}</b> : t('nothing')}>
            {!perio.current ? <p className="text-xs text-muted-foreground">{t('noPerio')}</p>
              : !probed || !isProbeable(probed.status) ? <p className="text-xs text-muted-foreground">{absent ? t('absentPerio') : probed?.status === 'pontic' ? t('ponticPerio') : t('noPerio')}</p>
                : <><p className="text-xs text-muted-foreground">{t('probedOn', { date: formatDisplayDate(perio.current.date) })}</p><SitesTable tooth={probed} /></>}
          </Fold>
        )}

        <Fold key={`image-${module}`} title={t('image')} open={view.technical} value={onImage ? t('marks', { count: onImage }) : t('nothing')}>{imageFindings}</Fold>
        {own.length > 0 && <Fold title={t('root')} value={t('estimated')}><Measures items={own} fdi={fdi} onSelect={onSelect} /></Fold>}
        {history.length > 0 && (
          <Fold title={t('history')} value={t('since', { date: formatDisplayDate(history[history.length - 1].date) })}>
            <ol className="space-y-1">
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
          </Fold>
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
