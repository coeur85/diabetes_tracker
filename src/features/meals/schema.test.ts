import {
  keepUntouchedNutrition,
  DESCRIPTION_REQUIRED_MESSAGE,
  DESCRIPTION_TOO_LONG_MESSAGE,
  guessMealCategory,
  mealItems,
  mealSchema,
  GRAMS_MESSAGE,
  KCAL_MESSAGE,
  hasNutrition,
  nutritionText,
  parseGrams,
  parseKcal,
  toMealInput,
} from './schema';

const NOW = Date.UTC(2026, 5, 1, 12, 0);
const schema = mealSchema('UTC', () => NOW);
const base = {
  category: 'lunch' as const,
  date: '2026-05-01',
  time: '13:00',
  carbs: '',
  protein: '',
  fat: '',
  kcal: '',
  nutritionSource: null as 'estimated' | 'manual' | null,
};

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
      ...base,
      category: 'breakfast' as const,
      description: '\n Eggs\nApple\n\nToast \n',
      date: '2026-05-31',
      time: '08:00',
    };
    expect(toMealInput(values, 'UTC').description).toBe('Eggs\nApple\n\nToast');
  });
});

describe('nutrition parsing', () => {
  it('parseGrams accepts 0 to 1000, comma or dot, rounded to one decimal', () => {
    expect(parseGrams('0')).toBe(0);
    expect(parseGrams('1000')).toBe(1000);
    expect(parseGrams(' 42.5 ')).toBe(42.5);
    expect(parseGrams('42,5')).toBe(42.5);
    expect(parseGrams('12.34')).toBe(12.3);
    expect(parseGrams('12.35')).toBe(12.4);
  });

  it('parseGrams rejects blank, negative, text and out-of-range values', () => {
    for (const text of ['', ' ', '-1', '1000.1', '1001', 'abc', '1e2', '.5', '1.2.3']) {
      expect(parseGrams(text)).toBeNull();
    }
  });

  it('parseKcal accepts whole numbers 0 to 10000 only', () => {
    expect(parseKcal('0')).toBe(0);
    expect(parseKcal('10000')).toBe(10000);
    expect(parseKcal(' 450 ')).toBe(450);
    for (const text of ['', '-1', '10001', '450.5', '450,5', 'abc']) {
      expect(parseKcal(text)).toBeNull();
    }
  });

  it('nutritionText and hasNutrition', () => {
    expect(nutritionText(null)).toBe('');
    expect(nutritionText(0)).toBe('0');
    expect(nutritionText(42.5)).toBe('42.5');
    const none = { carbs_g: null, protein_g: null, fat_g: null, kcal: null };
    expect(hasNutrition(none)).toBe(false);
    expect(hasNutrition({ ...none, kcal: 0 })).toBe(true);
  });
});

describe('nutrition in the meal schema', () => {
  const fields = (extra: Partial<typeof base>) => messages('Pasta', extra);

  it('treats blank fields as valid', () => {
    expect(fields({})).toBeNull();
    expect(fields({ carbs: '  ' })).toBeNull();
  });

  it('accepts valid values and reports each invalid field', () => {
    expect(fields({ carbs: '60,5', protein: '0', fat: '1000', kcal: '10000' })).toBeNull();
    expect(fields({ carbs: '1001' })).toEqual([GRAMS_MESSAGE]);
    expect(fields({ protein: '-1', fat: 'x' })).toEqual([GRAMS_MESSAGE, GRAMS_MESSAGE]);
    expect(fields({ kcal: '12.5' })).toEqual([KCAL_MESSAGE]);
    expect(GRAMS_MESSAGE).toBe('Enter grams between 0 and 1000');
    expect(KCAL_MESSAGE).toBe('Enter whole kcal between 0 and 10000');
  });
});

describe('toMealInput nutrition', () => {
  const input = (extra: Partial<typeof base>) =>
    toMealInput({ ...base, description: 'Pasta', ...extra }, 'UTC');

  it('maps blank to null and leaves the source null when nothing is set', () => {
    expect(input({ nutritionSource: 'estimated' })).toMatchObject({
      carbs_g: null,
      protein_g: null,
      fat_g: null,
      kcal: null,
      nutrition_source: null,
    });
  });

  it('keeps the given source, defaulting to manual when values are set', () => {
    expect(input({ carbs: '60.5', kcal: '400', nutritionSource: 'estimated' })).toMatchObject({
      carbs_g: 60.5,
      protein_g: null,
      kcal: 400,
      nutrition_source: 'estimated',
    });
    expect(input({ fat: '0' })).toMatchObject({ fat_g: 0, nutrition_source: 'manual' });
  });
});

describe('keepUntouchedNutrition', () => {
  const base = {
    occurred_at: '2026-12-20T10:00:00.000Z',
    time_zone: 'Africa/Cairo',
    category: 'lunch' as const,
    description: 'Rice',
  };
  const saved = {
    carbs_g: 45.5,
    protein_g: 20,
    fat_g: 12,
    kcal: 520,
    nutrition_source: 'estimated' as const,
  };

  it('leaves out nutrition the form did not change', () => {
    const update = keepUntouchedNutrition({ ...base, ...saved }, saved);
    expect(update).toEqual(base);
  });

  it('also leaves out unchanged blank nutrition', () => {
    const blank = {
      carbs_g: null,
      protein_g: null,
      fat_g: null,
      kcal: null,
      nutrition_source: null,
    };
    expect(keepUntouchedNutrition({ ...base, ...blank }, blank)).toEqual(base);
  });

  it('sends the whole set when any nutrition value changed', () => {
    const edited = { ...base, ...saved, kcal: 530, nutrition_source: 'manual' as const };
    expect(keepUntouchedNutrition(edited, saved)).toEqual(edited);
  });
});
