'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { Check, Eye, EyeOff, Loader2, Ruler, ScanLine, X } from 'lucide-react';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import { useHelpScope } from '@/components/help/help-scope';
import { useAsyncAction, useKeyedAsyncAction } from '@/hooks/use-async-action';
import { composeHelpId } from '@/lib/help/help-id';
import { dental3dApi } from '@/lib/dental3d/api';
import { toothColor } from '@/lib/dental3d/colors';
import { getErrorMessage } from '@/lib/error-utils';

import type { Dental3dJob, Dental3dMeasurement, Dental3dStructureGeometry, Dental3dStudy, Dental3dToothGeometry } from '@/lib/dental3d/types';

export interface SegmentLayer {
  id: string;
  group: 'structure' | 'tooth' | 'root';
  fdi: number | null;
  /** Qué estructura es (hueso, conducto…); los dientes y raíces no la llevan */
  structure?: string;
  label: string;
  color: string;
  visible: boolean;
  positions: Float32Array | null;
  buffer: ArrayBuffer | null;
}

const STRUCTURE_COLORS: Record<string, string> = {
  mandible: '#cbd5e1', maxilla: '#e2e8f0', canal: '#f59e0b', upper_teeth: '#fef3c7', lower_teeth: '#fef3c7',
};

interface SegmentationPanelProps {
  patientId: string;
  study: Dental3dStudy;
  stlStudies: Dental3dStudy[];
  onLayersChange: (layers: SegmentLayer[]) => void;
  /** Raíces (con su cresta y su ápice) y medidas, para la ficha del diente */
  onDetailsChange?: (details: SegmentationDetails) => void;
  /** Terminó una medición pedida en esta sesión */
  onMeasured?: () => void;
}

export interface SegmentationDetails {
  roots: Dental3dToothGeometry[];
  measurements: Dental3dMeasurement[];
}

export function SegmentationPanel({ patientId, study, stlStudies, onLayersChange, onDetailsChange, onMeasured }: SegmentationPanelProps) {
  const t = useTranslations('Dental3d.segmentation');
  const helpScope = useHelpScope();
  const [jobs, setJobs] = React.useState<Dental3dJob[]>([]);
  const [teeth, setTeeth] = React.useState<Dental3dToothGeometry[]>([]);
  const [structures, setStructures] = React.useState<Dental3dStructureGeometry[]>([]);
  const [roots, setRoots] = React.useState<Dental3dToothGeometry[]>([]);
  const [measurements, setMeasurements] = React.useState<Dental3dMeasurement[]>([]);
  const [layers, setLayers] = React.useState<SegmentLayer[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [refresh, setRefresh] = React.useState(0);

  const latest = (op: string) => jobs.find((j) => j.operation === op);
  const segJob = latest('segment_cbct');
  const measureJob = latest('measure_roots');
  const busy = jobs.some((j) => j.status === 'queued' || j.status === 'running');

  React.useEffect(() => {
    let alive = true;
    const load = () => dental3dApi.listJobs(patientId, study.id)
      .then((list) => { if (alive) setJobs(list); })
      .catch((e) => { if (alive) setError(getErrorMessage(e)); });
    load();
    return () => { alive = false; };
  }, [patientId, study.id, refresh]);

  // Mientras hay un trabajo en curso, se consulta su estado cada 3 s.
  React.useEffect(() => {
    if (!busy) return;
    const id = setInterval(() => setRefresh((r) => r + 1), 3000);
    return () => clearInterval(id);
  }, [busy]);

  const segDoneAt = segJob?.status === 'done' ? segJob.finishedAt : null;
  const measureDoneAt = measureJob?.status === 'done' ? measureJob.finishedAt : null;
  React.useEffect(() => {
    if (!segDoneAt) return;
    let alive = true;
    dental3dApi.getSegmentation(patientId, study.id)
      .then((r) => { if (alive) { setTeeth(r.teeth); setStructures(r.structures); setRoots(r.roots); } })
      .catch((e) => { if (alive) setError(getErrorMessage(e)); });
    return () => { alive = false; };
  }, [patientId, study.id, segDoneAt, measureDoneAt]);

  React.useEffect(() => {
    if (!measureDoneAt) return;
    let alive = true;
    dental3dApi.getMeasurements(patientId, study.id)
      .then((m) => { if (alive) setMeasurements(m); })
      .catch((e) => { if (alive) setError(getErrorMessage(e)); });
    return () => { alive = false; };
  }, [patientId, study.id, measureDoneAt]);

  // Mallas de la segmentación: se bajan una vez y se muestran como capas.
  React.useEffect(() => {
    const controller = new AbortController();
    const items: Omit<SegmentLayer, 'visible' | 'positions' | 'buffer'>[] = [
      ...structures.map((s) => ({ id: s.id, group: 'structure' as const, fdi: null, structure: s.structure, label: t(`structures.${s.structure}`),
        color: STRUCTURE_COLORS[s.structure] ?? '#94a3b8' })),
      ...teeth.map((g) => ({ id: g.id, group: 'tooth' as const, fdi: g.fdi, label: String(g.fdi), color: toothColor(g.fdi) })),
      ...roots.map((g) => ({ id: g.id, group: 'root' as const, fdi: g.fdi, label: String(g.fdi), color: toothColor(g.fdi, true) })),
    ];
    setLayers(items.map((i) => ({ ...i, visible: true, positions: null, buffer: null })));
    (async () => {
      for (const item of items) {
        const buffer = await dental3dApi.getMesh(patientId, item.id, controller.signal);
        const geometry = new STLLoader().parse(buffer);
        const positions = geometry.getAttribute('position').array as Float32Array;
        geometry.dispose();
        if (controller.signal.aborted) return;
        setLayers((prev) => prev.map((l) => (l.id === item.id ? { ...l, positions, buffer } : l)));
      }
    })().catch((e) => { if (!controller.signal.aborted) setError(getErrorMessage(e)); });
    return () => controller.abort();
  }, [patientId, teeth, structures, roots, t]);

  // Al terminar de medir en esta sesión, el servicio arma las sugerencias
  const measuring = React.useRef(false);
  React.useEffect(() => {
    if (measureJob?.status === 'queued' || measureJob?.status === 'running') measuring.current = true;
    else if (measureJob?.status === 'done' && measuring.current) { measuring.current = false; onMeasured?.(); }
  }, [measureJob?.status, onMeasured]);

  React.useEffect(() => { onLayersChange(layers); }, [layers, onLayersChange]);
  React.useEffect(() => { onDetailsChange?.({ roots, measurements }); }, [roots, measurements, onDetailsChange]);

  const segment = useAsyncAction(() => dental3dApi.createJob(patientId, study.id, 'segment_cbct'), {
    onSuccess: () => setRefresh((r) => r + 1), errorTitle: t('error'),
  });
  const measure = useAsyncAction(
    () => dental3dApi.createJob(patientId, study.id, 'measure_roots', { stlStudyIds: stlStudies.map((s) => s.id) }),
    { onSuccess: () => setRefresh((r) => r + 1), errorTitle: t('error') },
  );
  const review = useKeyedAsyncAction(
    (id: string, status: 'confirmed' | 'rejected') => dental3dApi.reviewGeometry(patientId, id, status),
    {
      onSuccess: (r) => setTeeth((prev) => prev.map((g) => (g.id === r.id ? { ...g, status: r.status as Dental3dToothGeometry['status'] } : g))),
      errorTitle: t('error'),
    },
  );

  const toggle = (id: string) => setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l)));
  const setGroup = (group: SegmentLayer['group'], visible: boolean) =>
    setLayers((prev) => prev.map((l) => (l.group === group ? { ...l, visible } : l)));
  const groupVisible = (group: SegmentLayer['group']) => layers.some((l) => l.group === group && l.visible);
  const groupHeader = (group: SegmentLayer['group'], count: number) => (
    <div className="flex items-center gap-1.5 pt-1 text-xs font-medium">
      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setGroup(group, !groupVisible(group))}
        aria-label={groupVisible(group) ? t('hide', { name: t(`group.${group}`) }) : t('show', { name: t(`group.${group}`) })}>
        {groupVisible(group) ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
      </Button>
      {t(`group.${group}`)} <span className="text-muted-foreground">({count})</span>
    </div>
  );

  const jobLine = (job: Dental3dJob | undefined) => job && (
    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
      {(job.status === 'queued' || job.status === 'running') && <Loader2 className="h-3 w-3 animate-spin" />}
      {t(`job.${job.status}`)}
      {job.status === 'done' && job.startedAt && job.finishedAt && (
        <span>· {t('job.took', {
          seconds: Math.round((new Date(job.finishedAt).getTime() - new Date(job.startedAt).getTime()) / 1000),
          memory: Math.round(job.peakRssMb ?? 0),
        })}</span>
      )}
    </p>
  );

  return (
    <section className="space-y-2" data-help-id={composeHelpId(helpScope, 'section', 'dental3d-segmentation')}>
      <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('title')}</h2>
      <Button variant="outline" size="sm" className="w-full" loading={segment.isPending}
        disabled={segJob?.status === 'queued' || segJob?.status === 'running'} onClick={() => segment.run()}
        data-help-id={composeHelpId(helpScope, 'btn', 'dental3d-segment')}>
        <ScanLine className="mr-1.5 h-4 w-4" />{teeth.length ? t('rerun') : t('run')}
      </Button>
      {jobLine(segJob)}
      {segJob?.status === 'failed' && <p className="text-xs text-destructive">{segJob.error}</p>}
      {error && <p className="text-xs text-destructive">{error}</p>}

      {layers.length > 0 && (
        <>
          <p className="text-[11px] text-muted-foreground">{t('aiNotice')}</p>
          {layers.some((l) => l.group === 'structure') && (
            <ul className="space-y-0.5">
              {layers.filter((l) => l.group === 'structure').map((l) => (
                <li key={l.id} className="flex items-center gap-1.5 text-xs">
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => toggle(l.id)}
                    aria-label={l.visible ? t('hide', { name: l.label }) : t('show', { name: l.label })}>
                    {l.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </Button>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: l.color }} />
                  <span className="min-w-0 flex-1 truncate">{l.label}</span>
                  {!l.positions && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
                </li>
              ))}
            </ul>
          )}

          {groupHeader('tooth', teeth.length)}
          <ul className="space-y-0.5">
            {layers.filter((l) => l.group === 'tooth').map((l) => {
              const tooth = teeth.find((g) => g.id === l.id);
              if (!tooth) return null;
              return (
                <li key={l.id} className="flex items-center gap-1.5 text-xs">
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => toggle(l.id)}
                    aria-label={l.visible ? t('hide', { name: l.label }) : t('show', { name: l.label })}>
                    {l.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </Button>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: l.color }} />
                  <span className="min-w-0 flex-1 truncate">{t('tooth', { fdi: tooth.fdi })}</span>
                  {!l.positions && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
                  {tooth.confidence != null && (
                    <span className="tabular-nums text-muted-foreground" title={t('confidenceHint')}>{Math.round(tooth.confidence * 100)}%</span>
                  )}
                  {tooth.status === 'proposed' ? (
                    <>
                      <Button variant="ghost" size="icon" className="h-6 w-6" loading={review.isPending(tooth.id)}
                        aria-label={t('confirm', { fdi: tooth.fdi })} onClick={() => review.run(tooth.id, tooth.id, 'confirmed')}>
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6" disabled={review.isPending(tooth.id)}
                        aria-label={t('reject', { fdi: tooth.fdi })} onClick={() => review.run(tooth.id, tooth.id, 'rejected')}>
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  ) : (
                    <Badge variant={tooth.status === 'confirmed' ? 'secondary' : 'outline'} className="text-[10px]">
                      {t(`status.${tooth.status}`)}
                    </Badge>
                  )}
                </li>
              );
            })}
          </ul>

          {roots.length > 0 && (
            <>
              {groupHeader('root', roots.length)}
              <p className="text-[11px] text-muted-foreground">{t('rootsNotice')}</p>
              <div className="flex flex-wrap gap-1">
                {layers.filter((l) => l.group === 'root').map((l) => (
                  <button key={l.id} type="button" onClick={() => toggle(l.id)} aria-pressed={l.visible}
                    title={l.visible ? t('hide', { name: t('root', { fdi: l.label }) }) : t('show', { name: t('root', { fdi: l.label }) })}
                    className={`h-6 min-w-[2rem] rounded border px-1 text-[11px] tabular-nums ${l.visible ? 'text-white' : 'bg-transparent text-muted-foreground'}`}
                    style={l.visible ? { background: l.color, borderColor: l.color } : undefined}>
                    {l.positions ? l.label : '…'}
                  </button>
                ))}
              </div>
            </>
          )}

          <Button variant="outline" size="sm" className="w-full" loading={measure.isPending} disabled={!teeth.length || busy}
            onClick={() => measure.run()} data-help-id={composeHelpId(helpScope, 'btn', 'dental3d-measure')}>
            <Ruler className="mr-1.5 h-4 w-4" />{t('measure')}
          </Button>
          {jobLine(measureJob)}
          {measureJob?.status === 'failed' && <p className="text-xs text-destructive">{measureJob.error}</p>}
          {measurements.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] text-muted-foreground">{t('measureNotice')}</p>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-muted-foreground">
                    <th className="font-normal">{t('col.tooth')}</th>
                    <th className="font-normal">{t('col.kind')}</th>
                    <th className="text-right font-normal">{t('col.value')}</th>
                  </tr>
                </thead>
                <tbody>
                  {measurements.map((m) => (
                    <tr key={m.id} className="border-t">
                      <td className="py-0.5">{m.otherFdi ? `${m.fdi}–${m.otherFdi}` : m.fdi}</td>
                      <td>{t(`kind.${m.kind}`)}{m.level ? ` (${m.level})` : ''}</td>
                      <td className="text-right tabular-nums" title={t(`confidence.${m.confidence}`)}>
                        {m.valueMm.toFixed(1)} ± {m.marginMm.toFixed(1)}
                        <span className={m.confidence === 'high' ? 'text-emerald-500' : m.confidence === 'medium' ? 'text-amber-500' : 'text-red-500'}> ●</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
