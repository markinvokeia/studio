import type { LabCatalog, LabCatalogAttribute, LabCatalogOption, LabProduct, LabProductAttribute, LabProductionStage, LabProductStage, LabStageSaveNode, LabStagesSavePayload, LabSubproduct } from '@/lib/types';

/**
 * Administración del catálogo de Imagen Lab: los cuatro niveles (familia, producto maestro,
 * subproducto y especificaciones) y los tiempos por etapa. Las reglas para pedir un trabajo están en
 * `lab-requests.ts`.
 */

export const MINUTES_PER_HOUR = 60;
/** Un día de plazo son 24 horas, igual que en lab_due_date. */
export const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;

export type LabDurationUnit = 'minutes' | 'hours' | 'days';

export const LAB_DURATION_FACTOR: Record<LabDurationUnit, number> = {
  minutes: 1,
  hours: MINUTES_PER_HOUR,
  days: MINUTES_PER_DAY,
};

/** La unidad más grande que da un número entero: 300 → 5 horas; 4320 → 3 días. */
export function labDurationUnit(minutes: number, units: readonly LabDurationUnit[]): LabDurationUnit {
  return (['days', 'hours', 'minutes'] as const).find((u) => units.includes(u) && minutes % LAB_DURATION_FACTOR[u] === 0) ?? units[0];
}

/** Partes para mostrar: días exactos, o horas y minutos. */
export function labDurationParts(minutes: number): { unit: LabDurationUnit; value: number }[] {
  if (minutes >= MINUTES_PER_DAY && minutes % MINUTES_PER_DAY === 0) return [{ unit: 'days', value: minutes / MINUTES_PER_DAY }];
  const parts = [
    { unit: 'hours' as const, value: Math.floor(minutes / MINUTES_PER_HOUR) },
    { unit: 'minutes' as const, value: minutes % MINUTES_PER_HOUR },
  ];
  return parts.filter((p) => p.value > 0);
}

export interface LabStageNode extends LabProductionStage {
  children: LabProductionStage[];
}

/** Etapas con sus subetapas, en orden. */
export function labStageTree(stages: LabProductionStage[]): LabStageNode[] {
  return stages.filter((s) => s.parent_id == null).map((s) => ({ ...s, children: stages.filter((c) => c.parent_id === s.id) }));
}

/** Una etapa como se manda a guardar. */
export const labStageNode = ({ id, updated_at, name, is_active }: LabStageSaveNode): LabStageSaveNode => ({
  ...(id != null ? { id, updated_at } : {}), name, is_active,
});

/** Se guarda el recorrido entero: el orden sale de la posición. */
export const toLabStagesPayload = (stages: LabStageNode[]): LabStagesSavePayload => ({
  stages: stages.map((s) => ({ ...labStageNode(s), children: s.children.map(labStageNode) })),
});

export interface LabStageSummary {
  /** Etapas activas que lleva el producto, sin contar subetapas. */
  count: number;
  /** De esas, cuántas no tienen tiempo. */
  undefinedCount: number;
  /** Suma de las que sí. El tiempo de una subetapa ya está en el de su etapa. */
  minutes: number;
}

export function labStageSummary(stages: LabProductStage[], productionStages: LabProductionStage[]): LabStageSummary {
  const top = stages.filter(({ stage_id }) => {
    const stage = productionStages.find((s) => s.id === stage_id);
    return stage != null && stage.parent_id == null && stage.is_active;
  });
  return {
    count: top.length,
    undefinedCount: top.filter((s) => s.standard_minutes == null).length,
    minutes: top.reduce((sum, s) => sum + (s.standard_minutes ?? 0), 0),
  };
}

/** Opciones activas que admite un producto. */
export function labAllowedOptions(attribute: LabCatalogAttribute, allowed: string[] | null): LabCatalogOption[] {
  return attribute.options.filter((o) => o.is_active && (!allowed || allowed.includes(o.code)));
}

export interface LabProductLevels {
  /** Nombres de los subproductos que se pueden pedir. */
  subproducts: string[];
  /** Las que se eligen en cada pedido. */
  specifications: string[];
}

export function labProductLevels(
  config: Pick<LabProductAttribute, 'attribute_id' | 'is_subproduct'>[],
  subproducts: Pick<LabSubproduct, 'option_code' | 'name' | 'is_active'>[],
  attributes: LabCatalogAttribute[],
): LabProductLevels {
  const levels: LabProductLevels = { subproducts: [], specifications: [] };
  config.forEach((c) => {
    const attribute = attributes.find((a) => a.id === c.attribute_id);
    if (!attribute || !attribute.is_active) return;
    if (c.is_subproduct) {
      levels.subproducts = subproducts
        .filter((s) => s.is_active && attribute.options.some((o) => o.code === s.option_code && o.is_active))
        .map((s) => s.name);
    } else levels.specifications.push(attribute.label);
  });
  return levels;
}

/**
 * Nombre que se propone para un subproducto, igual que la migración 209: «DOE (dispositivo…)» y
 * «Superior» → «DOE superior»; «Alineadores superiores».
 */
export function labSubproductName(productName: string, optionLabel: string): string {
  const base = productName.replace(/\s*\([^)]*\)/g, '').trim();
  // Una sigla («STL») queda como está.
  const label = /^\p{Lu}(?!\p{Lu})/u.test(optionLabel) ? optionLabel.charAt(0).toLowerCase() + optionLabel.slice(1) : optionLabel;
  const isPlural = /[^i]s$/i.test(base.split(' ')[0]) && /[aeo]r$/.test(label);
  return `${base} ${label}${isPlural ? 'es' : ''}`.trim();
}

/** Productos que piden una especificación. */
export function labProductsUsing(catalog: LabCatalog, attributeId: number): LabProduct[] {
  return catalog.families.flatMap((f) => f.products).filter((p) => p.attributes.some((a) => a.attribute_id === attributeId));
}
