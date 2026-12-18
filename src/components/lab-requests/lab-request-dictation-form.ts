import { emptyLabItem, LAB_SEDE, type LabRequestFormItem, type LabRequestFormValues } from './lab-request-schema';
import { itemStepKey, type LabFormTarget } from './lab-request-wizard';

import { cleanLabSpecs, findLabProduct } from '@/lib/lab-requests';
import { LAB_SEDE_VALUE, type LabDictationEdit } from '@/lib/voice/lab-request-dictation';

import type { DictationOutcome } from '@/components/voice/dictation-bar';
import type { LabCatalog, LabSpecifications } from '@/lib/types';

/** Cómo pasan los cambios dictados al formulario de la solicitud, y cómo se deshacen. Sin React. */

export interface LabDictationChange {
  edit: LabDictationEdit;
  outcome: DictationOutcome;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export interface ApplyLabDictationOptions {
  catalog: LabCatalog;
  agreementCode: string | null;
  /** Al derivar una orden, la orden queda aunque cambie el paciente. */
  keepStudyOrder: boolean;
}

export function applyLabDictation(
  values: LabRequestFormValues, edits: LabDictationEdit[], { catalog, agreementCode, keepStudyOrder }: ApplyLabDictationOptions,
): { next: LabRequestFormValues; changes: LabDictationChange[] } {
  let next: LabRequestFormValues = { ...values, items: [...values.items] };
  const changes: LabDictationChange[] = [];
  const indexOf = (id: string) => next.items.findIndex((i) => i.id === id);
  const lineOf = (item: LabRequestFormItem, specifications: LabSpecifications) => ({
    specifications, origin: item.origin, agreement: agreementCode, teeth_count: item.teeth.length, quantity: item.quantity || 1,
  });
  /** Cambia un trabajo y deja solo las especificaciones que siguen correspondiendo. */
  const updateItem = (id: string, change: (item: LabRequestFormItem) => LabRequestFormItem): boolean => {
    const at = indexOf(id);
    if (at < 0) return false;
    const changed = change(next.items[at]);
    const product = findLabProduct(catalog, changed.product_id);
    const specifications = product ? cleanLabSpecs(catalog, product, lineOf(changed, changed.specifications as LabSpecifications)) : changed.specifications;
    next.items[at] = { ...changed, specifications };
    return true;
  };
  const setField = <K extends keyof LabRequestFormValues>(key: K, value: LabRequestFormValues[K]): DictationOutcome => {
    if (same(next[key], value)) return 'same';
    next = { ...next, [key]: value };
    return 'set';
  };

  for (const edit of edits) {
    let outcome: DictationOutcome = 'set';
    switch (edit.kind) {
      case 'addItem': {
        const product = findLabProduct(catalog, edit.productId);
        next.items.push({ ...emptyLabItem(), id: edit.itemId, product_id: product?.id ?? null, product_name: product?.name ?? '' });
        outcome = 'added';
        break;
      }
      case 'removeItem': {
        const at = indexOf(edit.itemId);
        if (at < 0) { outcome = 'absent'; break; }
        next.items.splice(at, 1);
        // Un link de ese trabajo pasa a ser de toda la solicitud (como al guardar).
        next.external_links = next.external_links.map((l) => (l.item_id === edit.itemId ? { ...l, item_id: '' } : l));
        outcome = 'removed';
        break;
      }
      case 'duplicateItem': {
        const at = indexOf(edit.itemId);
        if (at < 0) { outcome = 'absent'; break; }
        next.items.splice(at + 1, 0, { ...next.items[at], id: edit.newItemId, teeth: [...next.items[at].teeth] });
        outcome = 'added';
        break;
      }
      case 'product': {
        const product = findLabProduct(catalog, edit.productId);
        const item = next.items[indexOf(edit.itemId)];
        if (!product || !item) { outcome = 'absent'; break; }
        if (item.product_id === product.id) { outcome = 'same'; break; }
        // Como elegirlo en la lista: los artículos vuelven a los del catálogo y las piezas, si no lleva, se quitan.
        updateItem(edit.itemId, (i) => ({ ...i, product_id: product.id, product_name: product.name, articles: null, teeth: product.allows_teeth ? i.teeth : [] }));
        break;
      }
      case 'option': {
        const item = next.items[indexOf(edit.itemId)];
        if (!item) { outcome = 'absent'; break; }
        const attribute = catalog.attributes.find((a) => a.code === edit.code);
        const specs = item.specifications as LabSpecifications;
        const current = specs[edit.code];
        const { [edit.code]: _old, ...rest } = specs;
        let value: LabSpecifications[string] | undefined;
        if (attribute?.input_type === 'multiselect') {
          const list = Array.isArray(current) ? current : current != null ? [String(current)] : [];
          if (list.includes(edit.option) === edit.on) { outcome = edit.on ? 'same' : 'absent'; break; }
          const updated = edit.on ? [...list, edit.option] : list.filter((c) => c !== edit.option);
          value = updated.length > 0 ? updated : undefined;
          outcome = edit.on ? 'added' : 'removed';
        } else if (edit.on) {
          if (String(current) === edit.option) { outcome = 'same'; break; }
          value = edit.option;
        } else {
          if (String(current) !== edit.option) { outcome = 'absent'; break; }
          value = undefined;
          outcome = 'removed';
        }
        updateItem(edit.itemId, (i) => ({ ...i, specifications: value === undefined ? rest : { ...rest, [edit.code]: value } }));
        break;
      }
      case 'specValue': {
        const item = next.items[indexOf(edit.itemId)];
        if (!item) { outcome = 'absent'; break; }
        const { [edit.code]: old, ...rest } = item.specifications as LabSpecifications;
        if (same(old ?? null, edit.value)) { outcome = 'same'; break; }
        updateItem(edit.itemId, (i) => ({ ...i, specifications: edit.value === null ? rest : { ...rest, [edit.code]: edit.value as string | number } }));
        if (edit.value === null) outcome = 'removed';
        break;
      }
      case 'teeth': {
        const item = next.items[indexOf(edit.itemId)];
        if (!item) { outcome = 'absent'; break; }
        const teeth = edit.mode === 'set' ? edit.teeth
          : edit.mode === 'remove' ? item.teeth.filter((t) => !edit.teeth.includes(t))
            : [...item.teeth, ...edit.teeth.filter((t) => !item.teeth.includes(t))];
        if (same([...teeth].sort(), [...item.teeth].sort())) { outcome = edit.mode === 'remove' ? 'absent' : 'same'; break; }
        updateItem(edit.itemId, (i) => ({ ...i, teeth }));
        outcome = edit.mode === 'remove' ? 'removed' : edit.mode === 'set' ? 'set' : 'added';
        break;
      }
      case 'quantity': case 'origin': case 'indications': case 'dueDate': {
        const key = edit.kind === 'dueDate' ? 'due_date' : edit.kind;
        const item = next.items[indexOf(edit.itemId)];
        if (!item) { outcome = 'absent'; break; }
        if (same(item[key], edit.kind === 'quantity' ? edit.value : edit.kind === 'origin' ? edit.origin : edit.value)) { outcome = 'same'; break; }
        updateItem(edit.itemId, (i) => ({ ...i, [key]: edit.kind === 'origin' ? edit.origin : edit.value }));
        break;
      }
      case 'requiredDate': outcome = setField('required_date', edit.value); break;
      case 'sede': outcome = setField('sede', edit.sede === LAB_SEDE_VALUE ? LAB_SEDE : edit.sede); break;
      case 'channel': outcome = setField('channel', edit.channel); break;
      case 'agreement': outcome = setField('agreement_id', edit.agreementId); break;
      case 'notes': outcome = setField('internal_notes', edit.value); break;
      case 'patient': {
        if (!edit.patient) {
          if (!next.patient_id && !next.patient_name) { outcome = 'absent'; break; }
          next = { ...next, patient_id: '', patient_name: '', patient_document: '' };
          outcome = 'removed';
          break;
        }
        if (edit.patient.id === next.patient_id) { outcome = 'same'; break; }
        next = {
          ...next, patient_id: edit.patient.id, patient_name: edit.patient.name, patient_document: edit.patient.document,
          // Otra persona, otra orden. Al derivar, la orden ya está elegida.
          study_order_id: keepStudyOrder ? next.study_order_id : '',
        };
        break;
      }
      case 'patientFree':
        next = { ...next, patient_id: '', patient_name: edit.name, patient_document: edit.document, study_order_id: keepStudyOrder ? next.study_order_id : '' };
        break;
      case 'doctor': {
        if (!edit.doctor) {
          if (!next.doctor_id) { outcome = 'absent'; break; }
          next = { ...next, doctor_id: '', doctor_name: '' };
          outcome = 'removed';
          break;
        }
        if (edit.doctor.id === next.doctor_id) { outcome = 'same'; break; }
        next = { ...next, doctor_id: edit.doctor.id, doctor_name: edit.doctor.name };
        break;
      }
      case 'register':
        // No cambia la solicitud: abre el alta.
        continue;
    }
    changes.push({ edit, outcome });
  }
  return { next, changes };
}

/** Lo de antes (`before`) si no se cambió después a mano (sigue como quedó, `after`). */
const pick = <T>(current: T, after: T, before: T): T => (same(current, after) ? before : current);

/** Vuelve a como estaba antes de una frase, sin tocar lo que se cambió a mano después. */
export function revertLabDictation(current: LabRequestFormValues, after: LabRequestFormValues, before: LabRequestFormValues): LabRequestFormValues {
  const out = { ...current };
  (Object.keys(current) as (keyof LabRequestFormValues)[]).forEach((key) => {
    if (key === 'items') return;
    (out as Record<string, unknown>)[key] = pick(current[key], after[key], before[key]);
  });
  const find = (list: LabRequestFormItem[], id: string) => list.find((i) => i.id === id);
  // Cada trabajo por su cuenta: los agregados por la frase se van y los quitados vuelven a su lugar.
  const items: LabRequestFormItem[] = [];
  current.items.forEach((item) => {
    const was = find(before.items, item.id);
    const left = find(after.items, item.id);
    if (!left || !same(item, left)) items.push(item);
    else if (was) items.push(was);
  });
  before.items.forEach((item, at) => {
    if (find(after.items, item.id) || find(current.items, item.id)) return;
    items.splice(Math.min(at, items.length), 0, item);
  });
  out.items = items;
  return out;
}

/** Dónde se ve lo que cambió: el paso y el campo (`data-lab-field`). */
export function labDictationTarget(edit: LabDictationEdit, catalog: LabCatalog): LabFormTarget | null {
  switch (edit.kind) {
    case 'addItem': case 'product': return { step: itemStepKey(edit.itemId), field: 'product' };
    case 'duplicateItem': return { step: itemStepKey(edit.newItemId), field: 'product' };
    case 'removeItem': return null;
    case 'option': case 'specValue': {
      const label = catalog.attributes.find((a) => a.code === edit.code)?.label ?? '';
      return { step: itemStepKey(edit.itemId), field: `spec:${label}` };
    }
    case 'teeth': return { step: itemStepKey(edit.itemId), field: 'teeth' };
    case 'indications': return { step: itemStepKey(edit.itemId), field: 'indications' };
    case 'quantity': return { step: itemStepKey(edit.itemId), field: 'quantity' };
    case 'origin': return { step: itemStepKey(edit.itemId), field: 'origin' };
    case 'dueDate': return { step: itemStepKey(edit.itemId), field: 'due_date' };
    case 'sede': return { step: 'order', field: 'sede' };
    case 'channel': return { step: 'order', field: 'channel' };
    case 'agreement': return { step: 'order', field: 'agreement' };
    case 'requiredDate': return { step: 'order', field: 'required_date' };
    case 'notes': return { step: 'order', field: 'notes' };
    case 'patient': case 'patientFree': return { step: 'order', field: 'patient' };
    case 'doctor': return { step: 'order', field: 'doctor' };
    case 'register': return { step: 'order', field: edit.role };
  }
}
