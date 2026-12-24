'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, Rows3, SlidersHorizontal } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';

import { useHelpScope } from '@/components/help/help-scope';
import { listToothMarks } from '@/components/users/dental-record/odontogram-state';
import { StatusDot, STATUS_ORDER } from '@/components/users/dental-record/tooth-inspector';
import { isReplaced } from '@/lib/dental3d/clinical';
import { DEPTH_HEX, SUMMARY_HEX } from '@/lib/dental3d/clinical-paint';
import { imageDay } from '@/lib/dental3d/image-set';
import { composeHelpId } from '@/lib/help/help-id';
import { cn, formatDisplayDate } from '@/lib/utils';

import type { Dental3dStudy } from '@/lib/dental3d/types';
import { ON } from './styles';
import type { ChartMode, ClinicalView, Layers3d, Look } from './use-clinical-view';

const MODES: ChartMode[] = ['2d', '3d', 'both'];

interface StageBarProps {
  view: ClinicalView;
  /** Hay una imagen 3D a la vista */
  has3d: boolean;
  hasCuts: boolean;
  base: Dental3dStudy | null;
  choices: Dental3dStudy[];
  onBase: (id: string) => void;
  children?: React.ReactNode;
}

/** Encima de cada vista: qué se está viendo y de cuándo es. Los botones cambian cómo se ve, nunca los datos. */
export function StageBar({ view, has3d, hasCuts, base, choices, onBase, children }: StageBarProps) {
  const t = useTranslations('Dental3d.clinical');
  const helpScope = useHelpScope();
  const { module, clinical, asOf, setAsOf, chartMode } = view;
  const session = clinical ? view[clinical].current : null;
  const kind = base ? t(`stage.${base.kind}`) : '';
  const showImage = has3d && base && (module === 'summary' || module === 'models' || (clinical !== 'aesthetic' && chartMode !== '2d'));
  const title = clinical ? t(`modules.${clinical}`) : module === 'summary' && !has3d ? t('modules.odontogram') : kind;
  const day = clinical ? session?.date : module === 'summary' && !has3d ? view.odontogram.current?.date : base ? imageDay(base) : undefined;
  return (
    <div className={cn('flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1.5 border-b bg-card px-4 py-1.5', asOf && 'bg-amber-500/10')}>
      <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-sm">
        <b className="font-semibold">{title}</b>
        {day && <span className="text-xs tabular-nums text-muted-foreground">{t('stage.on', { date: formatDisplayDate(day) })}</span>}
      </p>
      {asOf && (
        <p className="text-xs">{t('panel.past', { date: formatDisplayDate(asOf) })} <button type="button" className="ml-1 font-medium text-primary underline underline-offset-2" onClick={() => setAsOf(null)}>{t('panel.backToToday')}</button></p>
      )}
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {showImage && choices.length > 1 && (
          <Select value={base.id} onValueChange={onBase}>
            <SelectTrigger className="h-8 w-auto gap-2 text-xs" aria-label={t('stage.image')} title={t('stage.image')} data-help-id={composeHelpId(helpScope, 'field', 'dental3d-reference')}><SelectValue /></SelectTrigger>
            <SelectContent align="end">
              {choices.map((s) => <SelectItem key={s.id} value={s.id} className="text-xs">{module === 'models' ? `${s.label} · ${formatDisplayDate(imageDay(s))}` : `${t(`stage.${s.kind}Short`)} · ${formatDisplayDate(imageDay(s))}`}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {clinical && clinical !== 'aesthetic' && has3d && (
          <div className="flex rounded-md border" role="group" aria-label={t('chartMode.label')}>
            {MODES.map((m) => (
              <Button key={m} size="sm" variant="ghost" aria-pressed={chartMode === m} onClick={() => view.setChartMode(m)}
                className={cn('h-8 rounded-none px-3 text-xs first:rounded-l-md last:rounded-r-md', chartMode === m && ON)} data-help-id={composeHelpId(helpScope, 'btn', `dental3d-chart-${m}`)}>{t(`chartMode.${m}`)}</Button>
            ))}
          </div>
        )}
        {clinical && clinical !== 'aesthetic' && hasCuts && (
          <Button size="sm" variant="outline" className={cn('h-8 px-3 text-xs', view.cuts && ON)} aria-pressed={view.cuts} title={t('cutsHint')} onClick={() => view.setCuts(!view.cuts)}
            data-help-id={composeHelpId(helpScope, 'btn', 'dental3d-cuts')}><Rows3 className="mr-1.5 h-3.5 w-3.5" />{t('cuts')}</Button>
        )}
        {children}
      </div>
    </div>
  );
}

const Item = ({ color, children }: { color: string; children: React.ReactNode }) => (
  <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-black/10" style={{ background: color }} aria-hidden />{children}</li>
);

/** Debajo de cada vista: qué quiere decir cada color. En el odontograma la misma leyenda sirve de filtro. */
export function StageLegend({ view, has3d }: { view: ClinicalView; has3d: boolean }) {
  const t = useTranslations('Dental3d.clinical');
  const tStatus = useTranslations('DentalRecord.status');
  const helpScope = useHelpScope();
  const { module, state, statuses, setStatuses, perio, compared, findings } = view;
  const counts = React.useMemo(() => {
    const out = { indicated: 0, existing: 0, done: 0 };
    for (const [id, tooth] of Object.entries(state ?? {})) for (const m of listToothMarks(id, tooth)) out[m.status] += 1;
    return out;
  }, [state]);
  const bar = 'flex min-h-10 flex-wrap items-center gap-x-4 gap-y-1 border-t bg-card px-4 py-1.5 text-xs text-muted-foreground';
  if (module === 'summary' && has3d) {
    const absent = Object.keys(state ?? {}).some((id) => isReplaced(state, perio.current, Number(id)));
    return (
      <ul className={bar} aria-label={t('stage.legend')}>
        {findings.some((f) => f.severity === 'high') && <Item color={SUMMARY_HEX.high}>{t('findings.high')}</Item>}
        {findings.some((f) => f.severity === 'medium') && <Item color={SUMMARY_HEX.medium}>{t('findings.medium')}</Item>}
        <Item color="#EFE6D2">{t('stage.clear')}</Item>
        {absent && <Item color={SUMMARY_HEX.absent}>{t('stage.replaced')}</Item>}
        <li className="ml-auto max-md:hidden">{t('stage.tap')}</li>
      </ul>
    );
  }
  // Sin 3D, el resumen muestra el gráfico del odontograma: van sus colores
  if ((module === 'odontogram' || module === 'summary') && state) {
    return (
      <div className={bar} role="group" aria-label={t('odontogram.show')} data-help-id={composeHelpId(helpScope, 'section', 'dental3d-odontogram-status')}>
        {STATUS_ORDER.map((s) => (
          <button key={s} type="button" aria-pressed={statuses[s]} onClick={() => setStatuses((v) => ({ ...v, [s]: !v[s] }))} title={t('stage.toggle')}
            className={cn('flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-foreground hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', !statuses[s] && 'border-dashed text-muted-foreground line-through')}>
            <StatusDot status={s} className={cn('h-2.5 w-2.5', !statuses[s] && 'opacity-30')} />{tStatus(s)} <span className="tabular-nums text-muted-foreground">{counts[s]}</span>
          </button>
        ))}
        <span className="ml-auto max-md:hidden">{t('stage.tap')}</span>
      </div>
    );
  }
  if (module === 'perio' && perio.current) {
    const items = compared ? [['better', '#16A34A'], ['worse', DEPTH_HEX.s6]] as const : [['ok', DEPTH_HEX.ok], ['s4', DEPTH_HEX.s4], ['s5', DEPTH_HEX.s5], ['s6', DEPTH_HEX.s6]] as const;
    return (
      <ul className={bar} aria-label={t('stage.legend')}>
        <li className="font-medium text-foreground">{t(compared ? 'perio.change' : 'perio.depth')}</li>
        {items.map(([key, color]) => <Item key={key} color={color}>{t(`perio.legend.${key}`)}</Item>)}
        <li className="ml-auto max-md:hidden">{t('stage.tap')}</li>
      </ul>
    );
  }
  return null;
}

const LOOKS: Look[] = ['open', 'right', 'front', 'left', 'upper', 'lower'];
const TOGGLES = ['scan', 'roots', 'bone', 'labels'] as const satisfies (keyof Layers3d)[];
const PERIO_LAYERS = ['probes', 'bleeding', 'suppuration'] as const;

interface SceneToolsProps {
  view: ClinicalView;
  loading: boolean;
  /** Hay dientes numerados en la imagen */
  ready: boolean;
  /** Hay algo dibujado aunque no esté numerado */
  something: boolean;
  failed: boolean;
  hasRoots: boolean;
  gum: number;
  onLook: (look: Look) => void;
}

/** Sobre el 3D: desde dónde mirar y qué mostrar; si falta la imagen o la numeración, qué hacer. */
export function SceneTools({ view, loading, ready, something, failed, hasRoots, gum, onLook }: SceneToolsProps) {
  const t = useTranslations('Dental3d.clinical.scene');
  const tPerio = useTranslations('Dental3d.clinical.perio');
  const helpScope = useHelpScope();
  const { layers, setLayers, perioLayers, setPerioLayers, look, module } = view;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  if (!ready && (loading || !something)) {
    return (
      <div className="pointer-events-none absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted-foreground">
        {loading ? <span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />{t('preparing')}</span> : <p className="max-w-sm">{t(failed ? 'failed' : 'noNumbers')}</p>}
      </div>
    );
  }
  return (
    <>
      {ready && (
        <div className="absolute bottom-3 left-1/2 flex w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 overflow-x-auto rounded-full border bg-card/95 p-1 shadow-sm" role="group" aria-label={t('lookFrom')} onClick={stop} onPointerDown={stop}
          data-help-id={composeHelpId(helpScope, 'section', 'dental3d-look')}>
          {LOOKS.map((p) => (
            <button key={p} type="button" onClick={() => onLook(p)} title={t(`presetHint.${p}`)} aria-pressed={look === p}
              className={cn('h-7 shrink-0 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', look === p && ON)}>{t(`preset.${p}`)}</button>
          ))}
        </div>
      )}
      {!ready && <p className="pointer-events-none absolute bottom-3 left-1/2 w-max max-w-[90%] -translate-x-1/2 rounded-md bg-card/95 px-3 py-1.5 text-xs shadow-sm">{t('unnumbered')}</p>}
      <div className="absolute right-3 top-3 flex items-center gap-2" onClick={stop} onPointerDown={stop}>
        {loading && <span className="flex items-center gap-1.5 rounded-full bg-card/95 px-2.5 py-1 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" />{t('preparing')}</span>}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 bg-card/95 text-xs" data-help-id={composeHelpId(helpScope, 'section', 'dental3d-scene-layers')}><SlidersHorizontal className="mr-1.5 h-3.5 w-3.5" />{t('title')}</Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-64 space-y-3 p-3">
            {module === 'perio' && PERIO_LAYERS.map((k) => (
              <Label key={k} className="flex cursor-pointer items-center justify-between text-xs font-normal">{tPerio(`layer.${k}`)}<Switch checked={perioLayers[k]} onCheckedChange={(v) => setPerioLayers((l) => ({ ...l, [k]: v }))} /></Label>
            ))}
            {TOGGLES.filter((k) => hasRoots || k === 'labels').map((k) => (
              <Label key={k} className="flex cursor-pointer items-center justify-between text-xs font-normal">{t(k)}<Switch checked={layers[k]} disabled={k === 'bone' && look === 'open'} onCheckedChange={(v) => setLayers((l) => ({ ...l, [k]: v }))} /></Label>
            ))}
            <Label className="flex cursor-pointer items-center justify-between text-xs font-normal">{t('findings')}<Switch checked={view.image.show} onCheckedChange={view.image.setShow} /></Label>
            <div className={cn('space-y-2', !layers.scan && 'pointer-events-none opacity-50')}>
              <span className="text-xs">{t('gum')}</span>
              <Slider min={0} max={1} step={0.05} value={[1 - gum]} onValueChange={([v]) => setLayers((l) => ({ ...l, gum: 1 - v }))} aria-label={t('gum')} disabled={!layers.scan} />
            </div>
            {hasRoots && look === 'open' && <p className="text-[11px] text-muted-foreground">{t('boneHint')}</p>}
          </PopoverContent>
        </Popover>
      </div>
    </>
  );
}
