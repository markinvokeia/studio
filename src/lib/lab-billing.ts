import { labConditionMatches } from '@/lib/lab-requests';

import type {
  LabArticleProposal, LabCatalogAttribute, LabCondition, LabProductArticle, LabProposedArticle, LabRequestItem,
} from '@/lib/types';
import type { LabCatalogLine } from '@/services/lab-requests';

/**
 * Con qué artículo de FacturApp se factura un producto de Imagen Lab. Es la misma lógica de
 * lab_resolve_articles (migración 212), para probar las reglas antes de guardarlas; lo que se guarda en
 * un pedido lo decide siempre el servidor.
 */

/** Las comparaciones sueltas de una condición (lab_condition_leaves). */
export function labConditionLeaves(condition: LabCondition): LabCondition[] {
  const group = condition.all ?? condition.any;
  if (group) return group.flatMap(labConditionLeaves);
  return condition.attr || condition.field ? [condition] : [];
}

/** Por cuánto se multiplica la cantidad de la regla; null = falta el dato (lab_rule_quantity_base). */
function quantityBase(rule: LabProductArticle, line: LabCatalogLine, attributes: LabCatalogAttribute[]): number | null {
  if (rule.quantity_by === 'unit') return 1;
  if (rule.quantity_by === 'teeth') return line.teeth_count || null;
  if (rule.quantity_by === 'teeth_after_first') return line.teeth_count ? line.teeth_count - 1 : null;
  const code = attributes.find((a) => a.id === rule.quantity_attribute_id)?.code;
  const value = code ? line.specifications[code] : undefined;
  return value != null && /^\d+(\.\d+)?$/.test(String(value)) ? Number(value) || null : null;
}

export function resolveLabArticleRules(rules: LabProductArticle[], line: LabCatalogLine, attributes: LabCatalogAttribute[]): LabArticleProposal {
  const isRepeat = line.origin === 'repeat';
  const matched = rules.flatMap((rule, index) => {
    if (!labConditionMatches(rule.condition, line)) return [];
    const leaves = labConditionLeaves(rule.condition);
    // Una repetición no se cobra: solo cuentan las reglas que hablan del origen.
    const isWaived = isRepeat && !leaves.some((l) => l.field === 'origin');
    const base = quantityBase(rule, line, attributes);
    if (isWaived && rule.role === 'main') return [];
    if (rule.quantity_by === 'teeth_after_first' && (base ?? 0) <= 0) return [];
    const article: LabProposedArticle = {
      rule_id: index,
      service_id: rule.service_id ?? 0,
      code: rule.code ?? '',
      name: rule.name ?? '',
      priority: rule.priority,
      extra_mode: isWaived ? 'optional' : rule.extra_mode,
      choice_group: rule.choice_group,
      default_quantity: Number(rule.default_quantity) * (base ?? 1),
      quantity_missing: base == null,
    };
    return [{ rule, weight: leaves.length, article }];
  });

  const mains = matched.filter((m) => m.rule.role === 'main').sort((a, b) => b.rule.priority - a.rule.priority || b.weight - a.weight);
  const top = mains.filter((m) => m.rule.priority === mains[0].rule.priority && m.weight === mains[0].weight);
  const isAmbiguous = new Set(top.map((m) => m.rule.service_id)).size > 1;
  const extras = matched.filter((m) => m.rule.role === 'extra');
  const [winner] = top;

  return {
    main: winner && !isAmbiguous && winner.rule.service_id != null && winner.rule.service_is_active ? winner.article : null,
    no_charge: winner ? top.every((m) => m.rule.service_id == null) : isRepeat,
    ambiguous: isAmbiguous,
    candidates: isAmbiguous ? top.filter((m) => m.rule.service_id != null && m.rule.service_is_active).map((m) => m.article) : [],
    inactive: [
      ...top.filter((m) => m.rule.service_id != null && !m.rule.service_is_active),
      ...extras.filter((m) => !m.rule.service_is_active && m.article.extra_mode !== 'optional'),
    ].map((m) => m.article),
    extras: extras.filter((m) => m.rule.service_is_active).map((m) => m.article),
  };
}

/** Al producto le falta con qué facturarse, o usa un artículo dado de baja. */
export function labBillingNeedsReview(articles: LabProductArticle[]): boolean {
  return !articles.some((a) => a.role === 'main' && a.service_id != null)
    || articles.some((a) => a.service_id != null && !a.service_is_active);
}

export type LabBillingStatus = 'ok' | 'no_charge' | 'inactive' | 'ambiguous' | 'missing';

/** Cómo quedó un trabajo para facturar. Es un aviso: no frena la validación. */
export function labItemBilling({ articles, proposal }: Pick<LabRequestItem, 'articles' | 'proposal'>): LabBillingStatus {
  if (articles.some((a) => a.role === 'main')) return 'ok';
  if (proposal.no_charge) return 'no_charge';
  if (proposal.ambiguous) return 'ambiguous';
  return proposal.inactive.length > 0 ? 'inactive' : 'missing';
}
