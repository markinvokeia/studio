import { expect, test } from '@playwright/test';

import { labBillingNeedsReview, labItemBilling, resolveLabArticleRules } from '@/lib/lab-billing';
import { labAutoArticles } from '@/lib/lab-requests';

import type { LabCatalogAttribute, LabProductArticle } from '@/lib/types';
import type { LabCatalogLine } from '@/services/lab-requests';

/**
 * Con qué se factura un trabajo: tiene que dar lo mismo que lab_resolve_articles (migración 212).
 * Lógica pura, no necesita la app:
 *   pnpm exec playwright test e2e/tests/lab-requests/lab-billing-logic.spec.ts --project=chromium --no-deps
 */
const article = (id: number | null, change: Partial<LabProductArticle> = {}): LabProductArticle => ({
  service_id: id, code: id ? `A${id}` : null, name: id ? `Artículo ${id}` : null, price: 100, currency: 'UYU', service_is_active: true,
  role: 'main', condition: {}, priority: 0, extra_mode: null, choice_group: null, default_quantity: 1, quantity_by: 'unit',
  quantity_attribute_id: null, notes: null, ...change,
});
const extra = (id: number, change: Partial<LabProductArticle> = {}) => article(id, { role: 'extra', extra_mode: 'required', ...change });
const line = (change: Partial<LabCatalogLine> = {}): LabCatalogLine => ({ specifications: {}, origin: 'new', agreement: null, teeth_count: 0, quantity: 1, ...change });
const ATTRIBUTES = [{ id: 7, code: 'placas' }] as LabCatalogAttribute[];
const resolve = (rules: LabProductArticle[], change?: Partial<LabCatalogLine>) => resolveLabArticleRules(rules, line(change), ATTRIBUTES);

const SETIF = { field: 'agreement', eq: 'setif' } as const;

test.describe('Imagen Lab: se factura como (lógica)', () => {
  test('gana la excepción más específica, y antes la que tiene prioridad', () => {
    const rules = [article(1), article(2, { condition: SETIF }), article(3, { condition: { all: [SETIF, { attr: 'maxilar', eq: 'superior' }] } })];
    expect(resolve(rules).main?.service_id).toBe(1);
    expect(resolve(rules, { agreement: 'setif' }).main?.service_id).toBe(2);
    expect(resolve(rules, { agreement: 'setif', specifications: { maxilar: 'superior' } }).main?.service_id).toBe(3);
    expect(resolve([...rules, article(4, { priority: 10 })], { agreement: 'setif' }).main?.service_id).toBe(4);
  });

  test('las repeticiones no se cobran, salvo una regla de origen', () => {
    const free = resolve([article(1), extra(9)], { origin: 'repeat' });
    expect(free.no_charge).toBe(true);
    expect(labAutoArticles(free, 1)).toEqual([]);
    const charged = resolve([article(1), article(5, { condition: { field: 'origin', eq: 'repeat' } })], { origin: 'repeat' });
    expect(charged.no_charge).toBe(false);
    expect(charged.main?.service_id).toBe(5);
    expect(resolve([article(1)], { origin: 'reprint' }).main?.service_id).toBe(1);
  });

  test('un artículo dado de baja se avisa y no se reemplaza por otro', () => {
    const rules = [article(1), article(2, { condition: SETIF, service_is_active: false })];
    const result = resolve(rules, { agreement: 'setif' });
    expect(result.main).toBeNull();
    expect(result.inactive.map((a) => a.service_id)).toEqual([2]);
    expect(labItemBilling({ articles: [], proposal: result })).toBe('inactive');
    expect(labBillingNeedsReview(rules)).toBe(true);
  });

  test('una excepción puede no facturarse', () => {
    const result = resolve([article(1), article(null, { condition: SETIF })], { agreement: 'setif' });
    expect(result).toMatchObject({ main: null, no_charge: true, ambiguous: false });
    expect(labItemBilling({ articles: [], proposal: result })).toBe('no_charge');
  });

  test('dos artículos al mismo nivel: hay que elegir', () => {
    const result = resolve([article(1), article(2)]);
    expect(result).toMatchObject({ main: null, ambiguous: true });
    expect(result.candidates.map((a) => a.service_id)).toEqual([1, 2]);
  });

  test('cantidad por pieza, desde la segunda y por especificación', () => {
    const guide = [article(1), extra(2, { quantity_by: 'teeth_after_first' })];
    expect(labAutoArticles(resolve(guide, { teeth_count: 1 }), 1).map((a) => [a.service_id, a.quantity])).toEqual([[1, 1]]);
    expect(labAutoArticles(resolve(guide, { teeth_count: 3 }), 2).map((a) => [a.service_id, a.quantity])).toEqual([[1, 2], [2, 4]]);
    const aligners = [article(1, { quantity_by: 'attribute', quantity_attribute_id: 7 })];
    expect(resolve(aligners, { specifications: { placas: '12' } }).main?.default_quantity).toBe(12);
    expect(resolve(aligners).main).toMatchObject({ default_quantity: 1, quantity_missing: true });
  });
});
