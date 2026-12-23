import { addBusinessDays, addDays, format } from 'date-fns';

import type {
  LabArticleProposal, LabCatalog, LabCatalogAttribute, LabCatalogOption, LabCondition, LabFileKind, LabProduct, LabProductAttribute,
  LabRequestArticle, LabSpecifications, LabSubproduct,
} from '@/lib/types';
import type { LabCatalogLine } from '@/services/lab-requests';

/**
 * Reglas del catálogo de Imagen Lab, en el navegador: qué especificaciones pide un producto y qué
 * opciones admite. Son las mismas de la migración 194 (lab_condition_matches, lab_line_errors);
 * el servidor las vuelve a comprobar al guardar.
 */

const isEmpty = (value: unknown) =>
  value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);

export function labConditionMatches(condition: LabCondition | null | undefined, line: LabCatalogLine): boolean {
  if (!condition || Object.keys(condition).length === 0) return true;
  if (condition.all) return condition.all.every((c) => labConditionMatches(c, line));
  if (condition.any) return condition.any.some((c) => labConditionMatches(c, line));

  const value: unknown = condition.attr
    ? line.specifications[condition.attr]
    : (line as unknown as Record<string, unknown>)[condition.field ?? ''];
  if (condition.present !== undefined) return !isEmpty(value) === condition.present;
  if (isEmpty(value)) return false;

  const values = (Array.isArray(value) ? value : [value]).map(String);
  if (condition.eq !== undefined) return values.includes(String(condition.eq));
  if (condition.in) return condition.in.some((v) => values.includes(String(v)));
  if (condition.between) {
    const n = Number(value);
    return Number.isFinite(n) && n >= condition.between[0] && n <= condition.between[1];
  }
  return false;
}

export interface LabSpecField {
  attribute: LabCatalogAttribute;
  config: LabProductAttribute;
  options: LabCatalogOption[];
}

/** Opciones que ofrece el producto o alguno de sus subproductos. null = todas. */
export function labOfferedOptionCodes(product: LabProduct, config: LabProductAttribute): string[] | null {
  if (!config.allowed_option_codes) return null;
  return [...new Set([
    ...config.allowed_option_codes,
    ...product.subproducts.flatMap((s) => s.attributes.find((a) => a.attribute_id === config.attribute_id)?.allowed_option_codes ?? []),
  ])];
}

/**
 * Las especificaciones que corresponde pedir, con las opciones que admite cada una: las del producto,
 * con lo que cambia el subproducto elegido (lab_effective_attributes).
 */
export function labSpecFields(catalog: LabCatalog, product: LabProduct, line: LabCatalogLine): LabSpecField[] {
  const subproduct = labSubproductOf(product, line.specifications);
  return product.attributes.flatMap((base) => {
    const own = base.is_subproduct ? undefined : subproduct?.attributes.find((a) => a.attribute_id === base.attribute_id);
    if (own?.is_hidden) return [];
    const config: LabProductAttribute = own ? {
      ...base, is_required: own.is_required ?? base.is_required, allowed_option_codes: own.allowed_option_codes ?? base.allowed_option_codes,
    } : base;
    const attribute = catalog.attributes.find((a) => a.code === config.code);
    if (!attribute || !labConditionMatches(config.visible_when, line)) return [];
    const options = attribute.options.filter((o) =>
      (!config.allowed_option_codes || config.allowed_option_codes.includes(o.code))
      && config.option_rules.every((rule) => !labConditionMatches(rule.when, line) || rule.allowed.includes(o.code)));
    return [{ attribute, config, options }];
  });
}

/**
 * Quita lo que ya no corresponde (especificaciones ocultas, opciones incompatibles). Se repite
 * porque quitar una puede cambiar otra.
 */
export function cleanLabSpecs(catalog: LabCatalog, product: LabProduct, line: LabCatalogLine): LabSpecifications {
  let specs = line.specifications;
  for (let i = 0; i < 10; i += 1) {
    const next: LabSpecifications = {};
    for (const { attribute, options } of labSpecFields(catalog, product, { ...line, specifications: specs })) {
      const value = specs[attribute.code];
      if (isEmpty(value)) continue;
      const codes = options.map((o) => o.code);
      if (attribute.input_type === 'select') {
        if (codes.includes(String(value))) next[attribute.code] = value;
      } else if (attribute.input_type === 'multiselect') {
        const kept = (Array.isArray(value) ? value : [String(value)]).filter((v) => codes.includes(v));
        if (kept.length) next[attribute.code] = kept;
      } else {
        next[attribute.code] = value;
      }
    }
    if (JSON.stringify(next) === JSON.stringify(specs)) break;
    specs = next;
  }
  return specs;
}

export function findLabProduct(catalog: LabCatalog, id: number | null): LabProduct | undefined {
  if (id == null) return undefined;
  for (const family of catalog.families) {
    const product = family.products.find((p) => p.id === id);
    if (product) return product;
  }
  return undefined;
}

export function isSpecEmpty(value: unknown): boolean {
  return isEmpty(value);
}

/** El subproducto que corresponde a lo elegido, si el producto los tiene. */
export function labSubproductOf(product: LabProduct, specifications: LabSpecifications): LabSubproduct | undefined {
  const code = product.attributes.find((a) => a.is_subproduct)?.code;
  const value = code ? specifications[code] : undefined;
  return value == null ? undefined : product.subproducts.find((s) => s.option_code === String(value));
}

/** Entrega con el plazo estándar (lab_due_date, lab_turnaround_hours): hábiles = lunes a viernes. yyyy-MM-dd, o null sin plazo. */
export function labStandardDueDate(product: LabProduct, specifications: LabSpecifications, received: Date): string | null {
  const hours = labSubproductOf(product, specifications)?.standard_turnaround_hours ?? product.standard_turnaround_hours;
  if (hours == null) return null;
  const days = Math.ceil(hours / 24);
  return format(product.turnaround_business_hours ? addBusinessDays(received, days) : addDays(received, days), 'yyyy-MM-dd');
}

/** Lo que el servidor guardaría con la propuesta (lab_request_item_auto_articles). */
export function labAutoArticles(proposal: LabArticleProposal, quantity: number): LabRequestArticle[] {
  const out: LabRequestArticle[] = [];
  const add = (a: LabArticleProposal['extras'][number], role: 'main' | 'extra') => {
    if (out.some((x) => x.service_id === a.service_id)) return;
    out.push({ service_id: a.service_id, code: a.code, name: a.name, role, quantity: Number(a.default_quantity) * quantity });
  };
  if (proposal.main) add(proposal.main, 'main');
  const groups = new Set<string>();
  [...proposal.extras]
    .sort((a, b) => Number(b.extra_mode === 'required') - Number(a.extra_mode === 'required') || b.priority - a.priority)
    .forEach((extra) => {
      if (extra.extra_mode !== 'required' && extra.extra_mode !== 'suggested') return;
      const key = extra.choice_group ?? `rule-${extra.rule_id}`;
      if (groups.has(key)) return;
      groups.add(key);
      add(extra, 'extra');
    });
  return out;
}

/**
 * Las especificaciones guardadas, de a una. El servidor las manda en un texto («Maxilar: Superior ·
 * Material: Resina», lab_specs_text): así se muestran igual aunque después cambie el catálogo.
 */
export function labSpecPairs(text: string | null | undefined): { label: string; value: string }[] {
  const pairs: { label: string; value: string }[] = [];
  (text ?? '').split(' · ').filter(Boolean).forEach((part) => {
    const at = part.indexOf(': ');
    const last = pairs[pairs.length - 1];
    if (at > 0) pairs.push({ label: part.slice(0, at), value: part.slice(at + 2) });
    // Un texto libre puede llevar un « · » adentro: sigue siendo parte del anterior.
    else if (last) last.value += ` · ${part}`;
    else pairs.push({ label: '', value: part });
  });
  return pairs;
}

/** Límites de los archivos: los mismos que comprueba el flujo "Lab Requests". */
export const LAB_FILE_MAX_MB = 100;
export const LAB_FILE_ACCEPT = '.stl,.ply,.obj,.dcm,.dicom,.zip,.pdf,.jpg,.jpeg,.png,.webp,.heic';
const ALLOWED_FILE = /\.(stl|ply|obj|dcm|dicom|zip|pdf|jpe?g|png|webp|heic)$/i;

export type LabFileProblem = 'format' | 'empty' | 'size';

/** Por qué no se puede subir un archivo; null si está bien. n8n rechaza los vacíos sin explicar por qué. */
export function labFileProblem(file: File): LabFileProblem | null {
  if (!ALLOWED_FILE.test(file.name)) return 'format';
  if (file.size === 0) return 'empty';
  if (file.size > LAB_FILE_MAX_MB * 1024 * 1024) return 'size';
  return null;
}

/** Igual que lab_file_kind (196). */
export function labFileKind(name: string): LabFileKind | null {
  if (/\.(stl|ply|obj)$/i.test(name)) return 'stl';
  if (/\.(dcm|dicom|zip|rar|7z)$/i.test(name)) return 'dicom';
  if (/\.pdf$/i.test(name)) return 'pdf';
  if (/\.(jpe?g|png|webp|heic)$/i.test(name)) return 'photo';
  return null;
}

export type LabFileSource = 'item' | 'request' | 'link';

/** Con qué está cubierto un archivo que pide el producto; null = todavía falta. */
export function labFileSource(kind: LabFileKind, itemFiles: string[], requestFiles: string[], hasLink: boolean): LabFileSource | null {
  if (itemFiles.some((name) => labFileKind(name) === kind)) return 'item';
  if (requestFiles.some((name) => labFileKind(name) === kind)) return 'request';
  return hasLink && (kind === 'stl' || kind === 'dicom' || kind === 'link') ? 'link' : null;
}

/** Los ids los pone el cliente para poder reintentar un alta sin duplicarla. `randomUUID` no existe sin https. */
export function newLabId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
