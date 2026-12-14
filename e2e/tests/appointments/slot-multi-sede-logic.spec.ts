import { expect, test } from '../../fixtures/test.fixture';

import { filterExceptionsForSede, planSlotBlock, planSlotEnable, type ExceptionWrite } from '@/components/calendar/calendar-gaps';
import { parseClinicException } from '@/lib/clinic-exceptions';

import type { ClinicSchedule } from '@/lib/types';

/** Lógica pura (sin navegador): excepciones de varias sedes al habilitar o bloquear desde una. */

const DAY = new Date(2026, 11, 25);
const KEY = '2026-12-25';
const SCHEDULES: ClinicSchedule[] = [{ id: '1', day_of_week: 5, start_time: '08:00', end_time: '18:00', sede_id: '2' }];
const TEN_TO_TWELVE = { startMin: 600, endMin: 720 };

const row = (over: Record<string, unknown>) => parseClinicException({
  id: 9, date: KEY, dates: [KEY], recurrence: 'once', is_open: false, start_time: '08:00', end_time: '18:00', notes: 'n', ...over,
});
const writes = (list: ExceptionWrite[]) => list.map(({ type, exception: e }) => [type, e.id, e.sede_ids, e.dates, e.start_time, e.end_time]);

test.describe('Excepciones de varias sedes', () => {
  test('el parser acepta la lista, el literal de Postgres y el sede_id viejo', () => {
    expect(row({ sede_ids: [3, 1] }).sede_ids).toEqual(['1', '3']);
    expect(row({ sede_ids: '{1,2}' }).sede_ids).toEqual(['1', '2']);
    expect(row({ sede_ids: null, sede_id: 2 }).sede_ids).toEqual(['2']);
    expect(row({ sede_ids: null, sede_id: null }).sede_ids).toBeUndefined();
  });

  test('cada sede ve las suyas y las de toda la clínica', () => {
    const list = [row({ id: 1, sede_ids: [1, 2] }), row({ id: 2, sede_ids: [3] }), row({ id: 3 })];
    expect(filterExceptionsForSede(list, '2').map((e) => e.id)).toEqual(['1', '3']);
    expect(filterExceptionsForSede(list).map((e) => e.id)).toEqual(['3']);
  });

  test('habilitar un tramo saca sólo esa sede y conserva su resto del cierre', () => {
    const plan = planSlotEnable(DAY, SCHEDULES, [row({ sede_ids: [1, 2, 3] })], TEN_TO_TWELVE, { sedeId: '2' });
    expect(writes(plan.writes)).toEqual([
      ['create', '', ['2'], [KEY], '12:00', '18:00'],
      ['create', '', ['2'], [KEY], '08:00', '10:00'],
      ['update', '9', ['1', '3'], [KEY], '08:00', '18:00'],
    ]);
    expect(plan.resulting).toEqual([TEN_TO_TWELVE]);
    expect(plan.closureChanges[0].otherSedes).toBe(2);
  });

  test('habilitar todo el cierre sólo quita la sede', () => {
    const plan = planSlotEnable(DAY, SCHEDULES, [row({ sede_ids: [1, 2] })], { startMin: 480, endMin: 1080 }, { sedeId: '2' });
    expect(writes(plan.writes)).toEqual([['update', '9', ['1'], [KEY], '08:00', '18:00']]);
    expect(plan.resulting).toEqual([{ startMin: 480, endMin: 1080 }]);
  });

  test('con varias fechas la sede conserva las demás', () => {
    const dates = ['2026-12-24', KEY];
    const plan = planSlotEnable(DAY, SCHEDULES, [row({ sede_ids: [1, 2], dates })], { startMin: 480, endMin: 1080 }, { sedeId: '2' });
    expect(writes(plan.writes)).toEqual([
      ['create', '', ['2'], ['2026-12-24'], '08:00', '18:00'],
      ['update', '9', ['1'], dates, '08:00', '18:00'],
    ]);
  });

  test('un cierre de toda la clínica sigue bloqueado desde una sede', () => {
    const plan = planSlotEnable(DAY, SCHEDULES, [row({})], TEN_TO_TWELVE, { sedeId: '2' });
    expect(plan.locked.map((l) => l.reason)).toEqual(['otherScope']);
    expect(plan.writes).toEqual([]);
  });

  test('bloquear recorta la apertura compartida e ignora la de otras sedes', () => {
    const shared = row({ sede_ids: [1, 2], is_open: true });
    const others = row({ id: 10, sede_ids: [1, 3], is_open: true });
    const plan = planSlotBlock(DAY, SCHEDULES, [shared, others], TEN_TO_TWELVE, { sedeId: '2' });
    expect(writes(plan.writes)).toEqual([
      ['create', '', ['2'], [KEY], '10:00', '12:00'],
      ['create', '', ['2'], [KEY], '12:00', '18:00'],
      ['create', '', ['2'], [KEY], '08:00', '10:00'],
      ['update', '9', ['1'], [KEY], '08:00', '18:00'],
    ]);
    expect(plan.resulting).toEqual([{ startMin: 480, endMin: 600 }, { startMin: 720, endMin: 1080 }]);
  });
});
