import {
  DESCRIPTION_REQUIRED_MESSAGE,
  DESCRIPTION_TOO_LONG_MESSAGE,
  guessMealCategory,
  mealItems,
  mealSchema,
  toMealInput,
} from './schema';

const NOW = Date.UTC(2026, 5, 1, 12, 0);
const schema = mealSchema('UTC', () => NOW);
const base = { category: 'lunch' as const, date: '2026-05-01', time: '13:00' };

function messages(description: string, extra: Partial<typeof base> = {}) {
  const result = schema.safeParse({ ...base, ...extra, description });
  return result.success ? null : result.error.issues.map((i) => i.message);
}

describe('meal schema', () => {
  it('accepts 1 and 500 characters', () => {
    expect(messages('a')).toBeNull();
    expect(messages('a'.repeat(500))).toBeNull();
  });

  it('requires a description (blank and whitespace-only fail)', () => {
    expect(messages('')).toEqual([DESCRIPTION_REQUIRED_MESSAGE]);
    expect(messages('   \n ')).toEqual([DESCRIPTION_REQUIRED_MESSAGE]);
    expect(DESCRIPTION_REQUIRED_MESSAGE).toBe('Describe the meal');
  });

  it('rejects 501 characters, counted after trim', () => {
    expect(messages('a'.repeat(501))).toEqual([DESCRIPTION_TOO_LONG_MESSAGE]);
    expect(messages(`  ${'a'.repeat(500)}  `)).toBeNull();
  });

  it('rejects a future time and an unknown category', () => {
    expect(messages('Pasta', { date: '2026-06-01', time: '12:11' })).toEqual([
      "Time can't be in the future",
    ]);
    expect(schema.safeParse({ ...base, category: 'brunch', description: 'x' }).success).toBe(false);
  });

  it('trims the description in the payload', () => {
    const input = toMealInput({ ...base, description: '  Pasta  ' }, 'UTC');
    expect(input).toMatchObject({ description: 'Pasta', category: 'lunch', time_zone: 'UTC' });
  });
});

describe('guessMealCategory', () => {
  it.each([
    ['00:00', 'snack'],
    ['04:59', 'snack'],
    ['05:00', 'breakfast'],
    ['10:30', 'breakfast'],
    ['10:31', 'lunch'],
    ['15:00', 'lunch'],
    ['15:01', 'dinner'],
    ['21:00', 'dinner'],
    ['21:01', 'snack'],
    ['23:59', 'snack'],
  ])('%s is %s', (time, expected) => {
    expect(guessMealCategory(time)).toBe(expected);
  });
});

describe('mealItems', () => {
  it('splits on newlines, trims each item and drops blank lines', () => {
    expect(mealItems('Eggs\n  Apple \r\n\n\nToast\n')).toEqual(['Eggs', 'Apple', 'Toast']);
  });

  it('returns one item for a single line and none for blank text', () => {
    expect(mealItems('Pasta with sauce')).toEqual(['Pasta with sauce']);
    expect(mealItems(' \n ')).toEqual([]);
  });
});

describe('toMealInput line breaks', () => {
  it('keeps newlines inside the description and trims only the ends', () => {
    const values = {
      category: 'breakfast' as const,
      description: '\n Eggs\nApple\n\nToast \n',
      date: '2026-05-31',
      time: '08:00',
    };
    expect(toMealInput(values, 'UTC').description).toBe('Eggs\nApple\n\nToast');
  });
});
