// Qué imágenes se miran juntas. Un paciente puede tener varios escaneos y tomografías de distintas fechas: cargar todos
// a la vez los encima. Se elige uno principal y se suman solo los que comparten lugar con él.

import type { Dental3dRegistration, Dental3dStudy } from './types';

/** Alineaciones de cada STL */
export type StudyLinks = Map<string, Dental3dRegistration[]>;

const targets = (links: StudyLinks, id: string) => (links.get(id) ?? []).filter((r) => r.status !== 'rejected').map((r) => r.referenceStudyId);
const newestFirst = (studies: Dental3dStudy[]) => [...studies].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** La imagen con la que se abre: la más nueva; si es un escaneo alineado con una tomografía, la tomografía (trae las raíces). */
export function defaultBase(studies: Dental3dStudy[], links: StudyLinks): string | null {
  const [latest] = newestFirst(studies);
  if (!latest) return null;
  const aligned = targets(links, latest.id);
  return studies.find((s) => s.kind === 'cbct' && aligned.includes(s.id))?.id ?? latest.id;
}

/** Los STL que van con la imagen principal: ella misma, los alineados con ella y la otra arcada del mismo día. */
export function scansWith(base: Dental3dStudy, studies: Dental3dStudy[], links: StudyLinks): string[] {
  const stls = studies.filter((s) => s.kind === 'stl');
  const mine = targets(links, base.id);
  const linked = stls.filter((s) => s.id === base.id || mine.includes(s.id)
    || targets(links, s.id).some((id) => id === base.id || (base.kind === 'stl' && mine.includes(id))));
  if (base.kind === 'stl' && base.arch && !linked.some((s) => s.arch && s.arch !== base.arch)) {
    const at = Date.parse(base.createdAt);
    const pair = stls.filter((s) => s.arch && s.arch !== base.arch && !targets(links, s.id).length && Math.abs(Date.parse(s.createdAt) - at) < 86_400_000)
      .sort((a, b) => Math.abs(Date.parse(a.createdAt) - at) - Math.abs(Date.parse(b.createdAt) - at))[0];
    if (pair) linked.push(pair);
  }
  return linked.map((s) => s.id);
}

/** Una opción por juego de imágenes: la otra arcada de un escaneo no aparece como si fuera otra imagen. */
export function imageChoices(studies: Dental3dStudy[], links: StudyLinks): Dental3dStudy[] {
  const covered = new Set<string>();
  const out: Dental3dStudy[] = [];
  const order = [...newestFirst(studies.filter((s) => s.kind === 'cbct')), ...newestFirst(studies.filter((s) => s.kind === 'stl'))];
  for (const s of order) {
    if (covered.has(s.id)) continue;
    out.push(s);
    covered.add(s.id);
    for (const id of scansWith(s, studies, links)) covered.add(id);
  }
  return newestFirst(out);
}

/** Día de la imagen (YYYY-MM-DD): el del estudio DICOM o, en un escaneo, el de su carga. */
export function imageDay(study: Dental3dStudy): string {
  const d = study.meta.dicom?.studyDate;
  return d && /^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : study.createdAt.slice(0, 10);
}
