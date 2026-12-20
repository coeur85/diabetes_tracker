import type { GlucoseReading } from '../glucose/api';
import type { InsulinInjection } from '../insulin/api';
import type { Meal } from '../meals/api';
import {
  buildDayGroups,
  buildSummaryCards,
  daysInRange,
  formatGenerated,
  formatRangeLabel,
  formatRangeWithDays,
  hasRecords,
  isLowGlucose,
  reportFileName,
  reportHasEstimates,
  reportHasNutrition,
  ESTIMATE_NOTE,
  NUTRITION_NOTE,
  reportNote,
  REPORT_NOTE,
  reportRange,
  summarizeGlucose,
  summarizeInsulin,
  summarizeMeals,
  type ReportData,
  type ReportTypes,
} from './report';

const all: ReportTypes = { glucose: true, insulin: true, meals: true };

const g = (
  id: string,
  value: number,
  unit: 'mg/dL' | 'mmol/L' = 'mg/dL',
  at = '2026-12-01T08:00:00Z',
  tz = 'UTC',
): GlucoseReading => ({
  id,
  occurred_at: at,
  time_zone: tz,
  value,
  unit,
});
const ins = (
  id: string,
  units: number | null,
  at = '2026-12-01T09:00:00Z',
  tz = 'UTC',
): InsulinInjection => ({
  id,
  occurred_at: at,
  time_zone: tz,
  units,
});
const meal = (
  id: string,
  category: Meal['category'],
  description: string,
  at = '2026-12-01T10:00:00Z',
  tz = 'UTC',
): Meal => ({
  id,
  occurred_at: at,
  time_zone: tz,
  category,
  description,
  carbs_g: null,
  protein_g: null,
  fat_g: null,
  kcal: null,
  nutrition_source: null,
});

describe('ranges', () => {
  it('counts days inclusively', () => {
    expect(daysInRange('2026-12-01', '2026-12-07')).toBe(7);
    expect(daysInRange('2026-12-01', '2026-12-01')).toBe(1);
    expect(daysInRange('2026-12-30', '2027-01-02')).toBe(4);
  });

  it('labels ranges', () => {
    expect(formatRangeLabel('2026-12-01', '2026-12-07')).toBe('1 – 7 December 2026');
    expect(formatRangeLabel('2026-11-28', '2026-12-04')).toBe('28 November – 4 December 2026');
    expect(formatRangeLabel('2026-12-30', '2027-01-02')).toBe('30 December 2026 – 2 January 2027');
    expect(formatRangeLabel('2026-12-01', '2026-12-01')).toBe('1 December 2026');
    expect(formatRangeWithDays('2026-12-01', '2026-12-07')).toBe('1 – 7 December 2026 · 7 days');
    expect(formatRangeWithDays('2026-12-01', '2026-12-01')).toBe('1 December 2026 · 1 day');
  });

  it('names the file', () => {
    expect(reportFileName('2026-12-01', '2026-12-07')).toBe(
      'diabetes-report-2026-12-01-to-2026-12-07.pdf',
    );
  });

  it('turns whole local days into a UTC range', () => {
    expect(reportRange('2026-12-01', '2026-12-07', 'UTC')).toEqual({
      start: '2026-12-01T00:00:00.000Z',
      end: '2026-12-08T00:00:00.000Z',
    });
    // Cairo is UTC+2 in December.
    expect(reportRange('2026-12-01', '2026-12-01', 'Africa/Cairo')).toEqual({
      start: '2026-11-30T22:00:00.000Z',
      end: '2026-12-01T22:00:00.000Z',
    });
    // Ranges across a month end still add one day to "to".
    expect(reportRange('2026-12-31', '2026-12-31', 'UTC').end).toBe('2027-01-01T00:00:00.000Z');
  });

  it('formats the generated stamp in the given zone', () => {
    expect(formatGenerated(new Date('2026-12-18T12:20:00Z'), 'Africa/Cairo')).toBe(
      '18 December 2026, 14:20',
    );
  });
});

describe('glucose', () => {
  it('flags low values per unit', () => {
    expect(isLowGlucose(69, 'mg/dL')).toBe(true);
    expect(isLowGlucose(70, 'mg/dL')).toBe(false);
    expect(isLowGlucose(3.8, 'mmol/L')).toBe(true);
    expect(isLowGlucose(3.9, 'mmol/L')).toBe(false);
  });

  it('summarises a single unit', () => {
    expect(summarizeGlucose([g('a', 100), g('b', 201), g('c', 64)])).toEqual({
      count: 3,
      unitCount: 3,
      unit: 'mg/dL',
      average: '122',
      range: '64–201',
      other: null,
    });
  });

  it('uses the unit with more readings and never converts the other', () => {
    const s = summarizeGlucose([g('a', 100), g('b', 150), g('c', 7.8, 'mmol/L')]);
    expect(s.unit).toBe('mg/dL');
    expect(s.unitCount).toBe(2);
    expect(s.average).toBe('125');
    expect(s.other).toEqual({ unit: 'mmol/L', count: 1, average: '7.8' });
    const m = summarizeGlucose([g('a', 100), g('b', 6, 'mmol/L'), g('c', 7.5, 'mmol/L')]);
    expect(m.unit).toBe('mmol/L');
    expect(m.average).toBe('6.8');
    expect(m.range).toBe('6.0–7.5');
    expect(m.other).toEqual({ unit: 'mg/dL', count: 1, average: '100' });
  });

  it('breaks a tie in favour of mg/dL', () => {
    expect(summarizeGlucose([g('a', 6, 'mmol/L'), g('b', 100)]).unit).toBe('mg/dL');
  });

  it('handles no readings', () => {
    expect(summarizeGlucose([]).unit).toBeNull();
  });
});

describe('insulin and meals', () => {
  it('excludes null units from totals but counts the injection', () => {
    expect(summarizeInsulin([ins('a', 7), ins('b', null), ins('c', 10)], 7)).toEqual({
      count: 3,
      totalUnits: 17,
      perDay: '2.4',
    });
  });

  it('counts meals per category in category order, non-zero only', () => {
    const s = summarizeMeals([
      meal('a', 'snack', 'x'),
      meal('b', 'breakfast', 'x'),
      meal('c', 'snack', 'x'),
      meal('d', 'fourth_meal', 'x'),
    ]);
    expect(s).toEqual({
      count: 4,
      categories: 'Breakfast 1 · Snack 2 · Fourth meal 1',
      nutrition: null,
    });
  });
});

describe('summary cards', () => {
  it('builds only the ticked cards, with plurals', () => {
    const data: ReportData = {
      glucose: [g('a', 100), g('b', 7.8, 'mmol/L')],
      insulin: [ins('c', 1)],
      meals: [meal('d', 'lunch', 'x')],
    };
    const cards = buildSummaryCards(data, all, 1);
    expect(cards.map((c) => c.type)).toEqual(['glucose', 'insulin', 'meals']);
    expect(cards[0]).toMatchObject({ big: '100', bigLabel: 'mg/dL average' });
    expect(cards[0]?.lines).toEqual([
      '1 reading · range 100–100 mg/dL',
      '+ 1 reading in mmol/L (avg 7.8), not converted',
    ]);
    expect(cards[1]).toMatchObject({ big: '1', bigLabel: 'unit total' });
    expect(cards[1]?.lines).toEqual(['1 injection · 1.0 units per day on average']);
    expect(cards[2]).toMatchObject({ big: '1', bigLabel: 'meal', lines: ['Lunch 1'] });
    expect(
      buildSummaryCards(data, { glucose: false, insulin: true, meals: false }, 1),
    ).toHaveLength(1);
  });

  it('handles empty types', () => {
    const cards = buildSummaryCards({ glucose: [], insulin: [], meals: [] }, all, 7);
    expect(cards[0]).toMatchObject({ big: '0', bigLabel: 'readings', lines: [] });
    expect(cards[1]).toMatchObject({ big: '0', bigLabel: 'units total' });
    expect(cards[2]).toMatchObject({ big: '0', bigLabel: 'meals', lines: [] });
  });
});

describe('buildDayGroups', () => {
  it('groups by day ascending, entries oldest first, omitting empty days', () => {
    const data: ReportData = {
      glucose: [
        g('g2', 120, 'mg/dL', '2026-12-03T08:00:00Z'),
        g('g1', 60, 'mg/dL', '2026-12-01T08:00:00Z'),
      ],
      insulin: [ins('i1', 7, '2026-12-01T07:00:00Z'), ins('i2', null, '2026-12-03T07:00:00Z')],
      meals: [meal('m1', 'breakfast', 'Eggs\n\n Toast ', '2026-12-01T08:00:00Z')],
    };
    const days = buildDayGroups(data, all);
    expect(days.map((d) => d.heading)).toEqual([
      'Tuesday 1 December 2026',
      'Thursday 3 December 2026',
    ]);
    expect(days[0]?.counts).toBe('1 reading · 7 units · 1 meal');
    expect(days[1]?.counts).toBe('1 reading · 0 units · 0 meals');
    expect(days[0]?.entries.map((e) => [e.time, e.kind])).toEqual([
      ['07:00', 'insulin'],
      ['08:00', 'glucose'],
      ['08:00', 'meal'],
    ]);
    expect(days[0]?.entries[0]?.insulin).toBe('7 units');
    expect(days[0]?.entries[1]?.glucose).toEqual({ value: '60', unit: 'mg/dL', low: true });
    expect(days[0]?.entries[2]?.meal).toEqual({ category: 'Breakfast', items: 'Eggs, Toast' });
    expect(days[1]?.entries[0]?.insulin).toBe('—');
  });

  it('uses singular unit and omits unticked types', () => {
    const data: ReportData = { glucose: [g('a', 100)], insulin: [ins('i', 1)], meals: [] };
    const days = buildDayGroups(data, { glucose: false, insulin: true, meals: false });
    expect(days).toHaveLength(1);
    expect(days[0]?.counts).toBe('1 unit');
    expect(days[0]?.entries[0]?.insulin).toBe('1 unit');
  });

  it('places a record on the date of its own time zone', () => {
    // 23:30 UTC on 1 Dec is 01:30 on 2 Dec in Cairo.
    const data: ReportData = {
      glucose: [
        g('a', 100, 'mg/dL', '2026-12-01T23:30:00Z', 'Africa/Cairo'),
        g('b', 110, 'mg/dL', '2026-12-01T23:40:00Z', 'UTC'),
      ],
      insulin: [],
      meals: [],
    };
    const days = buildDayGroups(data, { glucose: true, insulin: false, meals: false });
    expect(days.map((d) => d.date)).toEqual(['2026-12-01', '2026-12-02']);
    expect(days[1]?.entries[0]?.time).toBe('01:30');
  });

  it('breaks ties by id', () => {
    const at = '2026-12-01T08:00:00Z';
    const days = buildDayGroups(
      { glucose: [g('b', 2, 'mg/dL', at), g('a', 1, 'mg/dL', at)], insulin: [], meals: [] },
      { glucose: true, insulin: false, meals: false },
    );
    expect(days[0]?.entries.map((e) => e.id)).toEqual(['a', 'b']);
  });
});

describe('hasRecords', () => {
  it('only looks at ticked types', () => {
    const data: ReportData = { glucose: [g('a', 100)], insulin: [], meals: [] };
    expect(hasRecords(data, all)).toBe(true);
    expect(hasRecords(data, { glucose: false, insulin: true, meals: true })).toBe(false);
  });
});

describe('nutrition', () => {
  const withN = (
    id: string,
    n: Partial<Pick<Meal, 'carbs_g' | 'protein_g' | 'fat_g' | 'kcal'>>,
    source: Meal['nutrition_source'],
    at = '2026-12-01T10:00:00Z',
  ): Meal => ({ ...meal(id, 'lunch', 'Rice', at), ...n, nutrition_source: source });
  const est = withN('e', { carbs_g: 45, protein_g: 12.5, fat_g: null, kcal: 520 }, 'estimated');
  const man = withN('m', { carbs_g: 30.5, kcal: 1000 }, 'manual', '2026-12-01T12:00:00Z');
  const none = meal('n', 'snack', 'Tea', '2026-12-01T14:00:00Z');
  const only = (meals: Meal[]): ReportData => ({ glucose: [], insulin: [], meals });
  const mealsOnly: ReportTypes = { glucose: false, insulin: false, meals: true };

  it('formats entry nutrition, marking estimated values, and omits it when absent', () => {
    const [d] = buildDayGroups(only([est, man, none]), mealsOnly);
    expect(d?.entries[0]?.meal?.nutrition).toEqual({
      carbs: '~45',
      protein: '~12.5',
      fat: null,
      kcal: '~520',
      estimated: true,
    });
    expect(d?.entries[1]?.meal?.nutrition).toEqual({
      carbs: '30.5',
      protein: null,
      fat: null,
      kcal: '1000',
      estimated: false,
    });
    expect(d?.entries[2]?.meal).toEqual({ category: 'Snack', items: 'Tea' });
  });

  it('adds period totals and partial coverage to the meals card', () => {
    const card = buildSummaryCards(only([est, man, none]), mealsOnly, 1)[0];
    expect(card?.lines).toEqual([
      'Lunch 2 · Snack 1',
      'Carbs ~75.5 g · Protein ~12.5 g · ~1,520 kcal',
      'Nutrition from 2 of 3 meals',
    ]);
  });

  it('has no estimate mark when every value is manual, and no coverage line when complete', () => {
    const card = buildSummaryCards(only([man]), mealsOnly, 1)[0];
    expect(card?.lines).toEqual(['Lunch 1', 'Carbs 30.5 g · 1,000 kcal']);
  });

  it('leaves the card unchanged without nutrition', () => {
    const card = buildSummaryCards(only([none]), mealsOnly, 1)[0];
    expect(card?.lines).toEqual(['Snack 1']);
    expect(summarizeMeals([none]).nutrition).toBeNull();
  });

  it('reports nutrition and estimates only for ticked meals', () => {
    expect(reportHasNutrition(only([none]), mealsOnly)).toBe(false);
    expect(reportHasNutrition(only([man]), mealsOnly)).toBe(true);
    expect(reportHasNutrition(only([man]), { ...mealsOnly, meals: false })).toBe(false);
    expect(reportHasEstimates(only([man]), mealsOnly)).toBe(false);
    expect(reportHasEstimates(only([est]), mealsOnly)).toBe(true);
    expect(ESTIMATE_NOTE).toContain('estimated by AI');
    expect(REPORT_NOTE).not.toContain('AI');
  });

  it('adds the insulin-dose advisory whenever nutrition is shown, not only with estimates', () => {
    expect(reportNote(only([none]), mealsOnly)).toBe(REPORT_NOTE);
    expect(reportNote(only([man]), mealsOnly)).toBe(`${REPORT_NOTE} ${NUTRITION_NOTE}`);
    expect(reportNote(only([est, man]), mealsOnly)).toBe(
      `${REPORT_NOTE} ${ESTIMATE_NOTE} ${NUTRITION_NOTE}`,
    );
    expect(reportNote(only([est]), { ...mealsOnly, meals: false })).toBe(REPORT_NOTE);
    expect(NUTRITION_NOTE).toContain('insulin doses');
  });
});
