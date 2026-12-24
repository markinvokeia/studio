'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { useAsyncAction, useKeyedAsyncAction } from '@/hooks/use-async-action';
import { useToast } from '@/hooks/use-toast';
import { dental3dApi } from '@/lib/dental3d/api';
import { getErrorMessage } from '@/lib/error-utils';

import type {
  Dental3dFinding, Dental3dFindingKind, Dental3dFindingStatus, Dental3dJob, Vec3,
} from '@/lib/dental3d/types';

/** Lo que se está marcando o corrigiendo; se guarda recién con el botón. */
export interface FindingDraft {
  /** El hallazgo que se corrige; sin él, es uno nuevo */
  editing: Dental3dFinding | null;
  studyId: string | null;
  center: Vec3 | null;
  radiusMm: number;
  fdi: number | null;
  kind: Dental3dFindingKind | null;
  note: string;
  pending: boolean;
}

const POLL_MS = 1500;
const POLL_TRIES = 40;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const running = (job: Dental3dJob) => job.status === 'queued' || job.status === 'running';

/** Hallazgos del paciente sobre sus estudios: leerlos, marcarlos, revisarlos y qué se ve. */
export function useImageFindings(patientId: string, canEdit: boolean) {
  const t = useTranslations('Dental3d.image');
  const { toast } = useToast();
  const [items, setItems] = React.useState<Dental3dFinding[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [show, setShow] = React.useState(true);
  const [hidden, setHidden] = React.useState<ReadonlySet<Dental3dFindingKind>>(new Set());
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<FindingDraft | null>(null);
  const alive = React.useRef(true);
  React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  // Cada carga lleva un turno: una respuesta vieja no pisa a la nueva
  const turn = React.useRef(0);
  const reload = React.useCallback(async () => {
    const mine = ++turn.current;
    setLoading(true);
    setError(null);
    try {
      const list = await dental3dApi.listFindings(patientId);
      if (turn.current === mine) setItems(list);
    } catch (e) {
      if (turn.current === mine) setError(getErrorMessage(e));
    } finally {
      if (turn.current === mine) setLoading(false);
    }
  }, [patientId]);
  React.useEffect(() => {
    setItems([]);
    setActiveId(null);
    setDraft(null);
    void reload();
    return () => { turn.current += 1; };
  }, [reload]);

  const put = (f: Dental3dFinding) => {
    turn.current += 1; // lo recién guardado es más nuevo que cualquier carga en curso
    setLoading(false);
    setItems((prev) => (prev.some((x) => x.id === f.id) ? prev.map((x) => (x.id === f.id ? f : x)) : [...prev, f]));
  };

  const review = useKeyedAsyncAction(
    (id: string, status: Dental3dFindingStatus) => dental3dApi.reviewFinding(patientId, id, status),
    { onSuccess: put, errorTitle: t('saveError') },
  );
  const remove = useAsyncAction(async (id: string) => { await dental3dApi.deleteFinding(patientId, id); return id; }, {
    onSuccess: (id) => {
      turn.current += 1;
      setItems((prev) => prev.filter((f) => f.id !== id));
      setActiveId(null);
      toast({ title: t('deleted') });
    },
    errorTitle: t('saveError'),
  });
  const save = useAsyncAction(async (d: FindingDraft) => {
    if (!d.studyId || !d.center || !d.fdi || !d.kind) return null;
    const body = { fdi: d.fdi, kind: d.kind, note: d.note.trim() || null, location: { center: d.center, radiusMm: d.radiusMm } };
    return d.editing ? dental3dApi.updateFinding(patientId, d.editing.id, body)
      : dental3dApi.createFinding(patientId, d.studyId, { ...body, status: d.pending ? 'pending' : 'confirmed' });
  }, {
    onSuccess: (f) => {
      if (!f) return;
      put(f);
      setDraft(null);
      setShow(true);
      setHidden((prev) => { const next = new Set(prev); next.delete(f.kind); return next; });
      setActiveId(f.id);
      toast({ title: t('saved', { fdi: f.fdi }) });
    },
    errorTitle: t('saveError'),
  });

  /** Espera las sugerencias que el servicio arma solo al terminar de medir. */
  const awaitSuggestions = React.useCallback(async (studyId: string) => {
    try {
      for (let i = 0; i < 10; i++) {
        await wait(POLL_MS);
        if (!alive.current) return;
        const jobs = await dental3dApi.listJobs(patientId, studyId);
        const measured = jobs.find((j) => j.operation === 'measure_roots' && j.status === 'done');
        const job = jobs.find((j) => j.operation === 'suggest_findings');
        if (job && !running(job) && (!measured || job.queuedAt >= (measured.finishedAt ?? ''))) break;
      }
      if (alive.current) await reload();
    } catch { /* la lista sigue como estaba; se puede pedir con el botón */ }
  }, [patientId, reload]);

  const suggest = useAsyncAction(async (studyId: string) => {
    let job = await dental3dApi.createJob(patientId, studyId, 'suggest_findings');
    for (let i = 0; i < POLL_TRIES && running(job) && alive.current; i++) {
      await wait(POLL_MS);
      job = await dental3dApi.getJob(patientId, job.id);
    }
    if (!alive.current) return null;
    if (running(job)) throw new Error(t('suggestSlow'));
    if (job.status === 'failed') throw new Error(job.error ?? t('suggestError'));
    await reload();
    return Number(job.result?.suggested ?? 0);
  }, {
    onSuccess: (count) => { if (count != null) toast({ title: t('suggested', { count }) }); },
    errorTitle: t('suggestError'),
  });

  const startDraft = (fdi: number | null) => {
    setShow(true);
    setActiveId(null);
    setDraft({ editing: null, studyId: null, center: null, radiusMm: 2, fdi, kind: null, note: '', pending: false });
  };
  const startEdit = (f: Dental3dFinding) => setDraft({
    editing: f, studyId: f.studyId, center: f.location.center, radiusMm: f.location.radiusMm, fdi: f.fdi, kind: f.kind, note: f.note ?? '', pending: f.status === 'pending',
  });
  const toggleKind = (kind: Dental3dFindingKind) => setHidden((prev) => {
    const next = new Set(prev);
    if (!next.delete(kind)) next.add(kind);
    return next;
  });

  return {
    items, loading, error, reload, canEdit, show, setShow, hidden, toggleKind, activeId, setActiveId,
    draft, setDraft, startDraft, startEdit, save, review, remove, suggest, awaitSuggestions,
  };
}

export type ImageFindings = ReturnType<typeof useImageFindings>;
