'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

import { useHelpScope } from '@/components/help/help-scope';
import { AestheticMap } from '@/components/users/aesthetic-record/aesthetic-map';
import { AestheticSessionDetails, AestheticStatusChip } from '@/components/users/aesthetic-record/aesthetic-timeline';
import { FaceIllustration, type FaceTone } from '@/components/users/aesthetic-record/face-models/face-illustration';
import { HintProvider } from '@/components/users/aesthetic-record/hint';
import { formatQuantity, type PlacedMark, placeMarks, resolveMark, resolveMarkProduct } from '@/components/users/aesthetic-record/layers';
import { getViewZoneIds, isFaceView, MAP_REGIONS, REGION_VIEWS } from '@/components/users/aesthetic-record/map-templates';
import { useZoneLabel } from '@/components/users/aesthetic-record/use-zone-label';
import { ZoneHistory } from '@/components/users/aesthetic-record/zone-history';
import { composeHelpId } from '@/lib/help/help-id';
import { cn, formatDisplayDate } from '@/lib/utils';

import type { AestheticBodyFigure, AestheticMapView, AestheticZoneId } from '@/lib/types';
import { ModulePanel } from './module-panel';
import type { ClinicalView } from './use-clinical-view';

/** El tono de piel que la persona eligió en la sesión de estética */
const TONE_KEY = 'aesthetic-model-tone';
function storedTone(): FaceTone {
  const saved = typeof window === 'undefined' ? null : window.localStorage.getItem(TONE_KEY);
  return saved === 'medium' || saved === 'dark' ? saved : 'light';
}

const VIEWS = MAP_REGIONS.flatMap((region) => REGION_VIEWS[region]);
const countIn = (marks: PlacedMark[], view: AestheticMapView) => marks.filter((p) => p.mark.view === view).length;

export function AestheticPanel({ view, onOpen }: { view: ClinicalView; onOpen: (id: string | null) => void }) {
  const t = useTranslations('Dental3d.clinical.aesthetic');
  const helpScope = useHelpScope();
  const { record, aesthetic, face, setFace, asOf } = view;
  const session = aesthetic.current;
  const sessions = React.useMemo(() => record.aesthetic.filter((s) => s.status !== 'void').sort((a, b) => a.date.localeCompare(b.date)), [record.aesthetic]);
  // La acumulación por zona también respeta la fecha mirada
  const upToDate = React.useMemo(() => sessions.filter((s) => !asOf || s.date <= asOf), [sessions, asOf]);

  // La zona puede estar en otra vista del cuerpo: se va a la que la muestra, primero donde haya marcas
  const showZone = (zone: AestheticZoneId | null) => {
    if (!zone || !session) { setFace((f) => ({ ...f, zone })); return; }
    const marked = placeMarks(session.layers).find((p) => p.mark.zone === zone)?.mark.view;
    setFace((f) => {
      const here = (f.map === null || getViewZoneIds(f.map).includes(zone)) ? f.map : null;
      return { ...f, zone, markId: null, map: marked ?? here ?? VIEWS.find((v) => getViewZoneIds(v).includes(zone)) ?? null };
    });
  };

  return (
    <ModulePanel view={view} module="aesthetic" onOpen={onOpen} sessions={sessions}
      chip={session && <span className="mt-1 inline-flex"><AestheticStatusChip status={session.status} completeness={session.completeness} /></span>}>
      {session && (
        <section className="space-y-2 border-t pt-3 text-xs"><AestheticSessionDetails session={session} /></section>
      )}
      {session && aesthetic.previous && (
        <Label className="flex cursor-pointer items-center justify-between gap-2 border-t pt-3 text-xs font-normal">
          {t('ghost', { date: formatDisplayDate(aesthetic.previous.date) })}
          <Switch checked={face.ghost} onCheckedChange={(ghost) => setFace((f) => ({ ...f, ghost }))} data-help-id={composeHelpId(helpScope, 'field', 'dental3d-aesthetic-ghost')} />
        </Label>
      )}
      {upToDate.length > 0 && (
        <section className="border-t pt-3" data-help-id={composeHelpId(helpScope, 'section', 'dental3d-aesthetic-zones')}>
          <ZoneHistory sessions={upToDate} selectedZone={face.zone} onSelectZone={showZone} onHoverZone={(hover) => setFace((f) => ({ ...f, hover }))} />
        </section>
      )}
    </ModulePanel>
  );
}

/** El mapa de la sesión en grande: cara o cuerpo, con el detalle de la marca elegida. */
export function AestheticPane({ view, patientSex }: { view: ClinicalView; patientSex?: AestheticBodyFigure | null }) {
  const t = useTranslations('Dental3d.clinical.aesthetic');
  const tRecord = useTranslations('AestheticRecord');
  const helpScope = useHelpScope();
  const [tone] = React.useState(storedTone);
  const { aesthetic, face, setFace } = view;
  const session = aesthetic.current;
  const marks = React.useMemo(() => placeMarks(session?.layers ?? []), [session]);
  const before = React.useMemo(() => (face.ghost ? placeMarks(aesthetic.previous?.layers ?? []) : []), [face.ghost, aesthetic.previous]);

  if (!session) return <div className="grid h-full place-items-center bg-background p-6 text-center text-xs text-muted-foreground">{t('nothing')}</div>;

  // Sin elegir, la vista con más marcas
  const map = face.map ?? VIEWS.reduce((best, v) => (countIn(marks, v) > countIn(marks, best) ? v : best), VIEWS[0]);
  // Los puntos del cuerpo dependen de la figura sobre la que se pusieron
  const figure = session.bodyFigure ?? patientSex ?? 'female';
  const selected = marks.find((p) => p.mark.id === face.markId) ?? null;
  const zones = [...new Set([face.zone, face.hover, selected?.mark.zone].filter((z): z is AestheticZoneId => !!z))];
  const select = (markId: string | null) => setFace((f) => ({ ...f, markId }));

  return (
    <div className="flex h-full min-h-0 flex-col bg-background" data-help-id={composeHelpId(helpScope, 'section', 'dental3d-aesthetic-map')}>
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 p-2">
        {MAP_REGIONS.map((region) => (
          <div key={region} className="flex items-center gap-1" role="group" aria-label={tRecord(`regions.${region}`)}>
            <span className="mr-1 text-[11px] text-muted-foreground">{tRecord(`regions.${region}`)}</span>
            {REGION_VIEWS[region].map((v) => {
              const count = countIn(marks, v);
              return (
                <button key={v} type="button" aria-pressed={v === map} aria-label={tRecord('map.regionWithCount', { region: tRecord(`views.${v}`), count })}
                  onClick={() => setFace((f) => ({ ...f, map: v, markId: null }))}
                  className={cn('flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs text-muted-foreground hover:border-primary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    v === map && 'border-primary bg-primary/10 font-medium text-foreground dark:bg-primary')}>
                  {tRecord(`viewsShort.${v}`)}{count > 0 && <span className="tabular-nums opacity-70">{count}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="relative min-h-0 flex-1">
        <HintProvider>
          <AestheticMap fill readOnly view={map} figure={figure} marks={marks} ghostMarks={before} selectedMarkId={face.markId} onSelectMark={select} highlightZones={zones}
            illustration={isFaceView(map) ? <FaceIllustration view={map} sex={patientSex ?? figure} tone={tone} /> : undefined} className="h-full p-3" />
        </HintProvider>
        {selected && <MarkCard placed={selected} onClose={() => select(null)} />}
      </div>
    </div>
  );
}

function MarkCard({ placed, onClose }: { placed: PlacedMark; onClose: () => void }) {
  const t = useTranslations('AestheticRecord');
  const tPanel = useTranslations('Dental3d.clinical.aesthetic');
  const zoneLabel = useZoneLabel();
  const { mark, layer, color, number } = placed;
  const values = resolveMark(layer, mark);
  const rows = [
    [t('point.zone'), mark.zone ? zoneLabel(mark.zone) : t('zones.none')],
    [t('point.quantity'), mark.quantity == null ? null : `${formatQuantity(mark.quantity)} ${layer.unitSymbol}`],
    [t('layers.product'), resolveMarkProduct(layer, mark) || null],
    [t('point.depth'), values.depth && t(`depths.${values.depth}`)],
    [t('point.technique'), values.technique && t(`techniques.${values.technique}`)],
    [t('point.lot'), values.lot],
    [t('point.lotExpiry'), values.lotExpiry && formatDisplayDate(values.lotExpiry)],
    [t('point.notes'), values.notes],
  ].filter((r): r is [string, string] => !!r[1]);
  return (
    <div className="absolute bottom-3 left-3 max-h-[60%] w-64 overflow-y-auto rounded-lg border bg-card p-3 text-xs shadow-md max-sm:right-3 max-sm:w-auto" role="region" aria-label={t(`mark.${mark.kind}`)}>
      <div className="flex items-start gap-2">
        <span className="mt-0.5 h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden />
        <p className="min-w-0 flex-1 text-sm font-semibold leading-snug">{layer.serviceName} <span className="font-normal text-muted-foreground">· {t(`mark.${mark.kind}`)} {number}</span></p>
        <Button variant="ghost" size="icon" className="-mr-1 -mt-1 h-6 w-6" onClick={onClose} aria-label={tPanel('closeMark')} title={tPanel('closeMark')}><X className="h-3.5 w-3.5" /></Button>
      </div>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {rows.map(([label, value]) => <React.Fragment key={label}><dt className="text-muted-foreground">{label}</dt><dd className="break-words">{value}</dd></React.Fragment>)}
      </dl>
    </div>
  );
}
