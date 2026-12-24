'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { Check, ChevronDown, Eye, EyeOff, Loader2, MapPin, Pencil, Ruler, Smile, Trash2, Undo2, X } from 'lucide-react';

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

import { useHelpScope } from '@/components/help/help-scope';
import { inOdontogram } from '@/lib/dental3d/clinical';
import { DEFAULT_RADIUS, FINDING_HEX, FINDING_KINDS } from '@/lib/dental3d/findings';
import { composeHelpId } from '@/lib/help/help-id';
import { cn, formatDisplayDate } from '@/lib/utils';

import type { Dental3dFinding, Dental3dFindingKind } from '@/lib/dental3d/types';
import type { ClinicalView } from './use-clinical-view';
import type { FindingDraft } from './use-image-findings';

/** Lo que se puede hacer con un hallazgo desde cualquier lista; lo arma el visor, que sabe dónde está cada uno. */
export interface FindingActions {
  goTo: (f: Dental3dFinding) => void;
  /** `false` si con la base elegida no se puede ubicar en la imagen */
  placed: (f: Dental3dFinding) => boolean;
  /** Sin permiso para registrar odontogramas no se ofrece */
  toOdontogram?: (f: Dental3dFinding) => void;
  authorOf: (userId: string | null) => string | null;
}

const FIRST = 3;
const isPermanent = (fdi: number | null): fdi is number => fdi != null && /^[1-4][1-8]$/.test(String(fdi));

const Dot = ({ kind, pending }: { kind: Dental3dFindingKind; pending?: boolean }) => (
  <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', pending && 'border-2 border-dashed')} aria-hidden
    style={pending ? { borderColor: FINDING_HEX[kind] } : { background: FINDING_HEX[kind] }} />
);

/** De dónde sale y qué dice, en una frase */
function useExplain() {
  const t = useTranslations('Dental3d.image');
  return (f: Dental3dFinding): string | null => {
    if (f.origin === 'measure') return t(`explain.${f.kind}`, { value: (f.valueMm ?? 0).toFixed(1), margin: (f.marginMm ?? 0).toFixed(1) });
    if (f.origin === 'ai') return t('explain.ai', { engine: f.engine ?? '', score: (f.score ?? 0).toFixed(2) });
    return null;
  };
}

export function FindingRow({ view, finding: f, actions, showTooth = true }: { view: ClinicalView; finding: Dental3dFinding; actions: FindingActions; showTooth?: boolean }) {
  const t = useTranslations('Dental3d.image');
  const explain = useExplain();
  const { image } = view;
  const open = image.activeId === f.id;
  const pending = f.status === 'pending';
  const name = t('of', { kind: t(`kind.${f.kind}`), fdi: f.fdi });
  const busy = image.review.isPending(f.id);
  const [confirming, setConfirming] = React.useState(false);
  const reviewer = actions.authorOf(f.reviewedBy);
  const author = actions.authorOf(f.createdBy);
  const text = explain(f);
  const recorded = f.status === 'confirmed' && inOdontogram(f, view.state);
  return (
    <li className={cn('rounded-md border', open && 'border-primary bg-primary/5 dark:bg-primary/20', f.status === 'rejected' && 'border-dashed')}>
      <div className="flex items-center gap-1 pr-1">
        <button type="button" onClick={() => (open ? image.setActiveId(null) : actions.goTo(f))} aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Dot kind={f.kind} pending={pending} />
          {showTooth && <b className="text-sm font-semibold tabular-nums">{f.fdi}</b>}
          <span className={cn('min-w-0 flex-1 truncate', f.status === 'rejected' && 'text-muted-foreground line-through')}>{f.kind === 'other' && f.note ? f.note : t(`kind.${f.kind}`)}</span>
        </button>
        {pending && image.canEdit && (
          <>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-emerald-700 dark:text-emerald-400" loading={busy} onClick={() => image.review.run(f.id, f.id, 'confirmed')}
              aria-label={t('confirm', { name })} title={t('confirm', { name })}><Check className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" disabled={busy} onClick={() => image.review.run(f.id, f.id, 'rejected')}
              aria-label={t('reject', { name })} title={t('reject', { name })}><X className="h-4 w-4" /></Button>
          </>
        )}
      </div>
      {open && (
        <div className="space-y-2 border-t px-2 py-2 text-xs">
          {text && <p>{text}</p>}
          {f.note && f.kind !== 'other' && <p className="whitespace-pre-wrap">{f.note}</p>}
          {!actions.placed(f) && <p className="text-amber-700 dark:text-amber-300">{t('notPlaced')}</p>}
          <p className="text-[11px] text-muted-foreground">
            {t(`origin.${f.origin}`)}{author && ` · ${author}`} · {formatDisplayDate(f.createdAt)}
            {f.reviewedAt && !(f.status === 'confirmed' && f.reviewedAt === f.createdAt) && <><br />{t(`reviewed.${f.status}`)}{reviewer && ` · ${reviewer}`} · {formatDisplayDate(f.reviewedAt)}</>}
          </p>
          {recorded && <p className="flex items-center gap-1 text-[11px] text-muted-foreground"><Smile className="h-3.5 w-3.5" />{t('inOdontogram')}</p>}
          {image.canEdit && (
            <div className="flex flex-wrap gap-1">
              {f.status === 'confirmed' && !recorded && actions.toOdontogram && (
                <Button variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={() => actions.toOdontogram?.(f)}><Smile className="mr-1 h-3.5 w-3.5" />{t('toOdontogram')}</Button>
              )}
              {f.status !== 'rejected' && <Button variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={() => image.startEdit(f)}><Pencil className="mr-1 h-3.5 w-3.5" />{t('edit')}</Button>}
              {!pending && <Button variant="outline" size="sm" className="h-7 px-2 text-xs" loading={busy} onClick={() => image.review.run(f.id, f.id, 'pending')}><Undo2 className="mr-1 h-3.5 w-3.5" />{t('reopen')}</Button>}
              {f.origin === 'manual' && <Button variant="outline" size="sm" className="h-7 px-2 text-xs text-destructive" onClick={() => setConfirming(true)}><Trash2 className="mr-1 h-3.5 w-3.5" />{t('delete')}</Button>}
            </div>
          )}
        </div>
      )}
      <AlertDialog open={confirming} onOpenChange={(next) => { if (!image.remove.isPending) setConfirming(next); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('deleteText', { name })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={image.remove.isPending}>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" disabled={image.remove.isPending} onClick={(e) => { e.preventDefault(); void image.remove.run(f.id); }}>
              {image.remove.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{t('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}

/** La capa de hallazgos: qué hay por revisar, qué está confirmado y qué se ve en la imagen. */
export function ImageFindingsPanel({ view, actions, suggestFrom, canMark }: {
  view: ClinicalView; actions: FindingActions;
  /** Tomografía con medidas de la que se pueden sacar sugerencias */
  suggestFrom?: string | null;
  canMark: boolean;
}) {
  const t = useTranslations('Dental3d.image');
  const helpScope = useHelpScope();
  const tList = useTranslations('Dental3d.clinical.findings');
  const { image, imageFindings } = view;
  const [rejectedOpen, setRejectedOpen] = React.useState(false);
  const by = (status: Dental3dFinding['status']) => imageFindings.filter((f) => f.status === status);
  const pending = by('pending'), confirmed = by('confirmed'), rejected = by('rejected');
  const kinds = FINDING_KINDS.filter((k) => imageFindings.some((f) => f.kind === k && f.status !== 'rejected'));
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({});
  const group = (title: string, list: Dental3dFinding[]) => {
    if (!list.length) return null;
    // Se acorta la lista, pero el elegido (por ejemplo, desde el 3D) siempre queda a la vista
    const shown = expanded[title] || list.length <= FIRST + 1 ? list : list.filter((f, i) => i < FIRST || f.id === image.activeId);
    return (
      <div className="space-y-1">
        <h3 className="text-[11px] font-medium text-muted-foreground">{title} <span className="tabular-nums">{list.length}</span></h3>
        <ul className="space-y-1">{shown.map((f) => <FindingRow key={f.id} view={view} finding={f} actions={actions} />)}</ul>
        {list.length > FIRST + 1 && (
          <Button variant="ghost" size="sm" className="h-7 w-full text-xs" onClick={() => setExpanded((v) => ({ ...v, [title]: !v[title] }))}>
            {expanded[title] ? tList('less') : tList('more', { count: list.length - shown.length })}
          </Button>
        )}
      </div>
    );
  };
  return (
    <section className="space-y-2" data-help-id={composeHelpId(helpScope, 'section', 'dental3d-image-findings')}>
      <div className="flex items-center gap-1.5">
        <h2 className="flex-1 text-xs font-semibold">{t('title')}</h2>
        {image.loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
        <Button variant="ghost" size="icon" className="h-7 w-7" aria-pressed={image.show} onClick={() => image.setShow((v) => !v)}
          aria-label={t(image.show ? 'hideAll' : 'showAll')} title={t(image.show ? 'hideAll' : 'showAll')}>{image.show ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}</Button>
      </div>
      {image.error && (
        <div className="space-y-1.5 text-xs"><p className="text-destructive">{t('loadError', { error: image.error })}</p>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => void image.reload()}>{t('retry')}</Button></div>
      )}
      {image.canEdit && (
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="h-8 flex-1 px-2 text-xs" disabled={!canMark || !!image.draft} title={canMark ? undefined : t('noImage')} onClick={() => image.startDraft(null)}
            data-help-id={composeHelpId(helpScope, 'btn', 'dental3d-mark-finding')}><MapPin className="mr-1 h-3.5 w-3.5" />{t('mark')}</Button>
          {suggestFrom && (
            <Button size="sm" variant="outline" className="h-8 flex-1 px-2 text-xs" loading={image.suggest.isPending} title={t('suggestHint')} onClick={() => image.suggest.run(suggestFrom)}
              data-help-id={composeHelpId(helpScope, 'btn', 'dental3d-suggest-findings')}>{!image.suggest.isPending && <Ruler className="mr-1 h-3.5 w-3.5" />}{t('suggest')}</Button>
          )}
        </div>
      )}
      {!image.loading && !image.error && !pending.length && !confirmed.length && <p className="text-xs text-muted-foreground">{t('empty')}</p>}
      {kinds.length > 1 && (
        <div className="flex flex-wrap gap-1" role="group" aria-label={t('filter')}>
          {kinds.map((k) => (
            <button key={k} type="button" aria-pressed={!image.hidden.has(k)} onClick={() => image.toggleKind(k)}
              className={cn('flex h-6 items-center gap-1.5 rounded-full border px-2 text-[11px] hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', image.hidden.has(k) && 'border-dashed text-muted-foreground line-through')}>
              <span className={cn('h-2 w-2 rounded-full', image.hidden.has(k) && 'opacity-30')} style={{ background: FINDING_HEX[k] }} />{t(`kind.${k}`)}
            </button>
          ))}
        </div>
      )}
      {pending.length > 0 && <p className="text-[11px] text-muted-foreground">{t('pendingNotice')}</p>}
      {group(t('pending'), pending)}
      {group(t('confirmed'), confirmed)}
      {rejected.length > 0 && (
        <div className="space-y-1">
          <button type="button" aria-expanded={rejectedOpen} onClick={() => setRejectedOpen((v) => !v)} className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground">
            <ChevronDown className={cn('h-3 w-3 transition-transform', !rejectedOpen && '-rotate-90')} />{t('rejected')} <span className="tabular-nums">{rejected.length}</span>
          </button>
          {rejectedOpen && <ul className="space-y-1">{rejected.map((f) => <FindingRow key={f.id} view={view} finding={f} actions={actions} />)}</ul>}
        </div>
      )}
    </section>
  );
}

/** Los hallazgos de un diente, dentro de su ficha. */
export function ToothFindings({ view, fdi, actions, canMark }: { view: ClinicalView; fdi: number; actions: FindingActions; canMark: boolean }) {
  const t = useTranslations('Dental3d.image');
  const list = view.imageFindings.filter((f) => f.fdi === fdi && f.status !== 'rejected');
  return (
    <>
      {list.length === 0 ? <p className="text-xs text-muted-foreground">{t('emptyTooth')}</p>
        : <ul className="space-y-1">{list.map((f) => <FindingRow key={f.id} view={view} finding={f} actions={actions} showTooth={false} />)}</ul>}
      {view.image.canEdit && canMark && (
        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => view.image.startDraft(fdi)}><MapPin className="mr-1 h-3.5 w-3.5" />{t('markHere')}</Button>
      )}
    </>
  );
}

/** Formulario de la marca: ocupa el lugar de la ficha del diente para no tapar la imagen que hay que tocar. */
export function FindingForm({ view, draft }: { view: ClinicalView; draft: FindingDraft }) {
  const t = useTranslations('Dental3d.image');
  const helpScope = useHelpScope();
  const { image } = view;
  const id = React.useId();
  const [fdiText, setFdiText] = React.useState(draft.fdi ? String(draft.fdi) : '');
  // El número también cambia desde afuera: al tocar otro diente en la imagen
  React.useEffect(() => { if (draft.fdi) setFdiText(String(draft.fdi)); }, [draft.fdi, draft.center]);
  const set = (patch: Partial<FindingDraft>) => image.setDraft((d) => d && { ...d, ...patch });
  const missing = !draft.center ? 'place' : !draft.kind ? 'kind' : !isPermanent(draft.fdi) ? 'tooth' : draft.kind === 'other' && !draft.note.trim() ? 'note' : null;
  const saving = image.save.isPending;
  return (
    <form className="flex min-h-0 flex-1 flex-col" aria-label={t(draft.editing ? 'editTitle' : 'newTitle')} data-help-id={composeHelpId(helpScope, 'section', 'dental3d-finding-form')}
      onSubmit={(e) => { e.preventDefault(); if (!missing) void image.save.run(draft); }}>
      <header className="flex items-center gap-2 border-b px-3 py-2.5">
        <h2 className="flex-1 text-sm font-semibold">{t(draft.editing ? 'editTitle' : 'newTitle')}</h2>
        <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={saving} onClick={() => image.setDraft(null)} aria-label={t('cancel')} title={`${t('cancel')} (Esc)`}><X className="h-4 w-4" /></Button>
      </header>
      <fieldset disabled={saving} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        <p className={cn('flex gap-1.5 rounded-md p-2 text-xs', draft.center ? 'bg-muted' : 'bg-primary/10')}>
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{t(draft.center ? 'placeOk' : 'placeHint')}
        </p>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-kind`} className="text-xs">{t('field.kind')}</Label>
          <Select value={draft.kind ?? ''} onValueChange={(v) => { const kind = v as Dental3dFindingKind; set(draft.editing ? { kind } : { kind, radiusMm: DEFAULT_RADIUS[kind] }); }}>
            <SelectTrigger id={`${id}-kind`} className="h-8 text-xs" data-help-id={composeHelpId(helpScope, 'field', 'dental3d-finding-kind')}><SelectValue placeholder={t('field.kindPlaceholder')} /></SelectTrigger>
            <SelectContent>
              {FINDING_KINDS.map((k) => (
                <SelectItem key={k} value={k} className="text-xs"><span className="flex items-center gap-2"><Dot kind={k} />{t(`kind.${k}`)}</span></SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-fdi`} className="text-xs">{t('field.tooth')}</Label>
          <Input id={`${id}-fdi`} className="h-8 w-20 text-sm tabular-nums" inputMode="numeric" maxLength={2} value={fdiText}
            data-help-id={composeHelpId(helpScope, 'field', 'dental3d-finding-tooth')}
            onChange={(e) => { const next = e.target.value.replace(/\D/g, ''); setFdiText(next); set({ fdi: next.length === 2 ? Number(next) : null }); }} />
          <p className="text-[11px] text-muted-foreground">{t('field.toothHint')}</p>
        </div>
        <div className="space-y-2">
          <Label className="text-xs">{t('field.size', { mm: draft.radiusMm * 2 })}</Label>
          <Slider min={0.5} max={8} step={0.5} value={[draft.radiusMm]} onValueChange={([radiusMm]) => set({ radiusMm })} aria-label={t('field.size', { mm: draft.radiusMm * 2 })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-note`} className="text-xs">{t(draft.kind === 'other' ? 'field.noteRequired' : 'field.note')}</Label>
          <Textarea id={`${id}-note`} className="min-h-16 text-xs" maxLength={1000} value={draft.note} onChange={(e) => set({ note: e.target.value })} />
        </div>
        {!draft.editing && (
          <Label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-normal">{t('field.pending')}<Switch checked={draft.pending} onCheckedChange={(pending) => set({ pending })} /></Label>
        )}
      </fieldset>
      <footer className="space-y-1.5 border-t p-3">
        {missing && <p className="text-[11px] text-muted-foreground">{t(`missing.${missing}`)}</p>}
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" className="flex-1" disabled={saving} onClick={() => image.setDraft(null)}>{t('cancel')}</Button>
          <Button type="submit" size="sm" className="flex-1" disabled={!!missing} loading={saving} data-help-id={composeHelpId(helpScope, 'btn', 'dental3d-finding-save')}>{t('save')}</Button>
        </div>
      </footer>
    </form>
  );
}
