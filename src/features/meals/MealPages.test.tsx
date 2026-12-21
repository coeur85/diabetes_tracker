import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { focusManager } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import { combineDateTime, currentTimeZone } from '../../lib/datetime';
import { renderRoutes } from '../../test-utils';
import { GRAMS_MESSAGE } from './schema';
import MealEditPage from './MealEditPage';
import MealListPage from './MealListPage';
import MealNewPage from './MealNewPage';

const mocks = vi.hoisted(() => ({
  listMeals: vi.fn(),
  getMeal: vi.fn(),
  createMeal: vi.fn(),
  updateMeal: vi.fn(),
  removeMeal: vi.fn(),
  invoke: vi.fn(),
}));

vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({ functions: { invoke: mocks.invoke } }),
}));

vi.mock('./api', () => ({
  listMeals: mocks.listMeals,
  getMeal: mocks.getMeal,
  createMeal: mocks.createMeal,
  updateMeal: mocks.updateMeal,
  removeMeal: mocks.removeMeal,
}));

const routes = [
  { path: '/meals', element: <MealListPage /> },
  { path: '/meals/new', element: <MealNewPage /> },
  { path: '/meals/:id', element: <MealEditPage /> },
];

beforeEach(() => {
  Object.values(mocks).forEach((m) => m.mockReset());
  mocks.listMeals.mockResolvedValue({ items: [], nextCursor: null });
});

function fillDateTime(date: string, time: string) {
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: date } });
  fireEvent.change(screen.getByLabelText('Time'), { target: { value: time } });
}

describe('MealNewPage', () => {
  it('has a five-option category grid with exactly one selected', () => {
    renderRoutes(routes, '/meals/new');
    const group = screen.getByRole('radiogroup', { name: 'Category' });
    expect(group.querySelectorAll('[role="radio"]')).toHaveLength(5);
    expect(group.querySelectorAll('[aria-checked="true"]')).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'Fourth meal' })).toBeInTheDocument();
  });

  it('requires a description', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, '/meals/new');
    fillDateTime('2025-06-01', '08:15');
    await user.click(screen.getByRole('button', { name: 'Save meal' }));
    expect(await screen.findByText('Describe the meal')).toBeInTheDocument();
    expect(mocks.createMeal).not.toHaveBeenCalled();
  });

  it('shows a character count near the limit and rejects 501 characters', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, '/meals/new');
    const box = screen.getByLabelText('What did you eat?');
    expect(screen.queryByText(/\/ 500/)).not.toBeInTheDocument();
    fireEvent.change(box, { target: { value: 'a'.repeat(450) } });
    expect(await screen.findByText('450 / 500')).toBeInTheDocument();
    fireEvent.change(box, { target: { value: 'a'.repeat(501) } });
    fillDateTime('2025-06-01', '08:15');
    await user.click(screen.getByRole('button', { name: 'Save meal' }));
    expect(
      await screen.findByText('Keep the description to 500 characters or fewer'),
    ).toBeInTheDocument();
  });

  it('disables submit while saving', async () => {
    const user = userEvent.setup();
    mocks.createMeal.mockReturnValue(new Promise(() => {}));
    renderRoutes(routes, '/meals/new');
    await user.type(screen.getByLabelText('What did you eat?'), 'Oats');
    fillDateTime('2025-06-01', '08:15');
    await user.click(screen.getByRole('button', { name: 'Save meal' }));
    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
  });

  it('saves category, trimmed description, occurred_at and the device zone', async () => {
    const user = userEvent.setup();
    mocks.createMeal.mockResolvedValue({});
    renderRoutes(routes, '/meals/new');
    await user.click(screen.getByRole('radio', { name: 'Dinner' }));
    await user.type(screen.getByLabelText('What did you eat?'), '  Pasta  ');
    fillDateTime('2025-06-01', '19:45');
    await user.click(screen.getByRole('button', { name: 'Save meal' }));
    await waitFor(() => expect(mocks.createMeal).toHaveBeenCalledTimes(1));
    const zone = currentTimeZone();
    expect(mocks.createMeal).toHaveBeenCalledWith({
      occurred_at: combineDateTime('2025-06-01', '19:45', zone),
      time_zone: zone,
      category: 'dinner',
      description: 'Pasta',
      carbs_g: null,
      protein_g: null,
      fat_g: null,
      kcal: null,
      nutrition_source: null,
    });
    expect(await screen.findByText('Meal saved')).toBeInTheDocument();
  });
});

describe('MealEditPage', () => {
  const record = {
    id: 'm1',
    occurred_at: '2025-03-10T05:30:00Z',
    time_zone: 'Asia/Tokyo',
    category: 'snack',
    description: 'Apple',
    carbs_g: null,
    protein_g: null,
    fat_g: null,
    kcal: null,
    nutrition_source: null,
  };

  it("shows the record's zone and keeps it on save", async () => {
    const user = userEvent.setup();
    mocks.getMeal.mockResolvedValue(record);
    mocks.updateMeal.mockResolvedValue(record);
    renderRoutes(routes, '/meals/m1');
    expect(await screen.findByLabelText('Time')).toHaveValue('14:30');
    expect(screen.getByLabelText('What did you eat?')).toHaveValue('Apple');
    expect(screen.getByRole('radio', { name: 'Snack', checked: true })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save meal' }));
    await waitFor(() => expect(mocks.updateMeal).toHaveBeenCalledTimes(1));
    // Nutrition the form left untouched is not sent, so it can't overwrite a newer save.
    expect(mocks.updateMeal).toHaveBeenCalledWith('m1', {
      occurred_at: '2025-03-10T05:30:00.000Z',
      time_zone: 'Asia/Tokyo',
      category: 'snack',
      description: 'Apple',
    });
    expect(await screen.findByText('Meal updated')).toBeInTheDocument();
  });

  it('does not null out nutrition that a refetch brought in after the form loaded', async () => {
    const user = userEvent.setup();
    mocks.getMeal.mockResolvedValue(record);
    mocks.updateMeal.mockResolvedValue(record);
    renderRoutes(routes, '/meals/m1');
    expect(await screen.findByLabelText('Carbs (g)')).toHaveValue('');
    // Another session saved carbs meanwhile; a window refocus refetches the record.
    mocks.getMeal.mockResolvedValue({ ...record, carbs_g: 30, nutrition_source: 'manual' });
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await waitFor(() => expect(mocks.getMeal).toHaveBeenCalledTimes(2));
    await user.click(screen.getByRole('button', { name: 'Save meal' }));
    await waitFor(() => expect(mocks.updateMeal).toHaveBeenCalledTimes(1));
    expect(mocks.updateMeal.mock.calls[0]![1]).not.toHaveProperty('carbs_g');
    expect(mocks.updateMeal.mock.calls[0]![1]).not.toHaveProperty('nutrition_source');
    focusManager.setFocused(undefined);
  });

  it('sends nutrition on edit only when it was changed', async () => {
    const user = userEvent.setup();
    mocks.getMeal.mockResolvedValue(record);
    mocks.updateMeal.mockResolvedValue(record);
    renderRoutes(routes, '/meals/m1');
    await user.type(await screen.findByLabelText('Carbs (g)'), '30');
    await user.click(screen.getByRole('button', { name: 'Save meal' }));
    await waitFor(() => expect(mocks.updateMeal).toHaveBeenCalledTimes(1));
    expect(mocks.updateMeal.mock.calls[0]![1]).toMatchObject({
      carbs_g: 30,
      protein_g: null,
      fat_g: null,
      kcal: null,
      nutrition_source: 'manual',
    });
  });

  it('deletes after confirmation', async () => {
    const user = userEvent.setup();
    mocks.getMeal.mockResolvedValue(record);
    mocks.removeMeal.mockResolvedValue(undefined);
    renderRoutes(routes, '/meals/m1');
    await user.click(await screen.findByRole('button', { name: 'Delete meal' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(mocks.removeMeal).toHaveBeenCalledWith('m1'));
    expect(await screen.findByText('Meal deleted')).toBeInTheDocument();
  });
});

describe('MealListPage', () => {
  it('shows the empty state', async () => {
    renderRoutes(routes, '/meals');
    expect(await screen.findByText('No meals yet.')).toBeInTheDocument();
  });

  it('shows category and description per row', async () => {
    mocks.listMeals.mockResolvedValue({
      items: [
        {
          id: 'm1',
          occurred_at: '2025-03-10T05:30:00Z',
          time_zone: 'UTC',
          category: 'fourth_meal',
          description: 'Toast',
          carbs_g: null,
          protein_g: null,
          fat_g: null,
          kcal: null,
          nutrition_source: null,
        },
      ],
      nextCursor: null,
    });
    renderRoutes(routes, '/meals');
    expect(await screen.findByText('Fourth meal')).toBeInTheDocument();
    expect(screen.getByText('Toast')).toBeInTheDocument();
  });
});

describe('MealForm nutrition', () => {
  const totals = { carbs_g: 45.5, protein_g: 20, fat_g: 12, kcal: 520 };
  const estimateOk = () =>
    mocks.invoke.mockResolvedValue({ data: { items: [], totals }, error: null });

  async function setup() {
    const user = userEvent.setup();
    mocks.createMeal.mockResolvedValue({});
    renderRoutes(routes, '/meals/new');
    await user.type(screen.getByLabelText('What did you eat?'), 'Rice');
    fillDateTime('2025-06-01', '19:45');
    return user;
  }

  const saved = () => mocks.createMeal.mock.calls[0]![0];

  it('fills the four fields from an estimate and saves it as estimated', async () => {
    estimateOk();
    const user = await setup();
    await user.click(screen.getByRole('button', { name: 'Estimate nutrition' }));
    expect(await screen.findByRole('button', { name: 'Estimate again' })).toBeInTheDocument();
    expect(mocks.invoke).toHaveBeenCalledWith('estimate-meal', { body: { description: 'Rice' } });
    expect(screen.getByLabelText('Carbs (g)')).toHaveValue('45.5');
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue('520');
    expect(
      screen.getByText(
        'Estimating sends the description to an AI service (OpenRouter). Estimate only. Check before using it for insulin doses.',
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save meal' }));
    await waitFor(() => expect(mocks.createMeal).toHaveBeenCalledTimes(1));
    expect(saved()).toMatchObject({
      carbs_g: 45.5,
      protein_g: 20,
      fat_g: 12,
      kcal: 520,
      nutrition_source: 'estimated',
    });
  });

  it('saves manual after editing an estimated value', async () => {
    estimateOk();
    const user = await setup();
    await user.click(screen.getByRole('button', { name: 'Estimate nutrition' }));
    await screen.findByRole('button', { name: 'Estimate again' });
    await user.clear(screen.getByLabelText('Protein (g)'));
    await user.type(screen.getByLabelText('Protein (g)'), '25');
    await user.click(screen.getByRole('button', { name: 'Save meal' }));
    await waitFor(() => expect(mocks.createMeal).toHaveBeenCalledTimes(1));
    expect(saved()).toMatchObject({ protein_g: 25, nutrition_source: 'manual' });
  });

  it('blocks saving while estimating', async () => {
    let finish: (value: unknown) => void = () => {};
    mocks.invoke.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const user = await setup();
    await user.click(screen.getByRole('button', { name: 'Estimate nutrition' }));
    expect(await screen.findByRole('button', { name: 'Save meal' })).toBeDisabled();
    // A submit that bypasses the disabled button is ignored too.
    fireEvent.submit(screen.getByRole('button', { name: 'Save meal' }).closest('form')!);
    expect(mocks.createMeal).not.toHaveBeenCalled();
    finish({ data: { items: [], totals }, error: null });
    await screen.findByRole('button', { name: 'Estimate again' });
    expect(screen.getByRole('button', { name: 'Save meal' })).toBeEnabled();
  });

  it('keeps the four fields read-only while estimating', async () => {
    let finish: (value: unknown) => void = () => {};
    mocks.invoke.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const user = await setup();
    await user.click(screen.getByRole('button', { name: 'Estimate nutrition' }));
    expect(await screen.findByRole('button', { name: 'Estimating…' })).toBeInTheDocument();
    for (const label of ['Carbs (g)', 'Protein (g)', 'Fat (g)', 'Calories (kcal)']) {
      expect(screen.getByLabelText(label)).toHaveAttribute('readonly');
    }
    finish({ data: { items: [], totals }, error: null });
    await screen.findByRole('button', { name: 'Estimate again' });
    expect(screen.getByLabelText('Carbs (g)')).not.toHaveAttribute('readonly');
  });

  it('saves manual when filled by hand, with the other values null', async () => {
    const user = await setup();
    await user.type(screen.getByLabelText('Carbs (g)'), '30,5');
    await user.click(screen.getByRole('button', { name: 'Save meal' }));
    await waitFor(() => expect(mocks.createMeal).toHaveBeenCalledTimes(1));
    expect(saved()).toMatchObject({
      carbs_g: 30.5,
      protein_g: null,
      fat_g: null,
      kcal: null,
      nutrition_source: 'manual',
    });
  });

  it('saves nulls when all fields are blank', async () => {
    const user = await setup();
    await user.type(screen.getByLabelText('Carbs (g)'), '3');
    await user.clear(screen.getByLabelText('Carbs (g)'));
    await user.click(screen.getByRole('button', { name: 'Save meal' }));
    await waitFor(() => expect(mocks.createMeal).toHaveBeenCalledTimes(1));
    expect(saved()).toMatchObject({ carbs_g: null, nutrition_source: null });
  });

  it('warns when the description changes after an estimate', async () => {
    estimateOk();
    const user = await setup();
    await user.click(screen.getByRole('button', { name: 'Estimate nutrition' }));
    await screen.findByRole('button', { name: 'Estimate again' });
    const hint = 'The description changed since the estimate. The numbers may be out of date.';
    expect(screen.queryByText(hint)).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('What did you eat?'), ' and beans');
    expect(await screen.findByText(hint)).toBeInTheDocument();
    expect(screen.getByLabelText('Carbs (g)')).toHaveValue('45.5');
  });

  it('shows a toast and keeps typed values when the estimate fails', async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: new Error('boom') });
    const user = await setup();
    await user.type(screen.getByLabelText('Fat (g)'), '9');
    await user.click(screen.getByRole('button', { name: 'Estimate nutrition' }));
    expect(await screen.findByText("Couldn't estimate nutrition. Try again.")).toBeInTheDocument();
    expect(screen.getByLabelText('Fat (g)')).toHaveValue('9');
    expect(screen.getByLabelText('Carbs (g)')).toHaveValue('');
  });

  it('disables the estimate button without a description', () => {
    renderRoutes(routes, '/meals/new');
    expect(screen.getByRole('button', { name: 'Estimate nutrition' })).toBeDisabled();
  });

  it('rejects invalid grams', async () => {
    const user = await setup();
    await user.type(screen.getByLabelText('Carbs (g)'), 'abc');
    await user.click(screen.getByRole('button', { name: 'Save meal' }));
    expect(await screen.findByText(GRAMS_MESSAGE)).toBeInTheDocument();
    expect(mocks.createMeal).not.toHaveBeenCalled();
  });

  it('offers "Estimate again" for an estimated record, without an out-of-date hint', async () => {
    mocks.getMeal.mockResolvedValue({
      id: 'm2',
      occurred_at: '2025-03-10T05:30:00Z',
      time_zone: 'UTC',
      category: 'lunch',
      description: 'Pasta',
      carbs_g: 60,
      protein_g: null,
      fat_g: null,
      kcal: null,
      nutrition_source: 'estimated',
    });
    renderRoutes(routes, '/meals/m2');
    expect(await screen.findByRole('button', { name: 'Estimate again' })).toBeInTheDocument();
    expect(screen.queryByText(/description changed/)).not.toBeInTheDocument();
  });
});

describe('MealListPage nutrition', () => {
  it('shows nutrition chips and extends the row label', async () => {
    mocks.listMeals.mockResolvedValue({
      items: [
        {
          id: 'm1',
          occurred_at: '2025-03-10T05:30:00Z',
          time_zone: 'UTC',
          category: 'lunch',
          description: 'Toast',
          carbs_g: 45,
          protein_g: null,
          fat_g: null,
          kcal: 520,
          nutrition_source: 'estimated',
        },
      ],
      nextCursor: null,
    });
    renderRoutes(routes, '/meals');
    expect(await screen.findByText('≈45 g')).toBeInTheDocument();
    expect(screen.getByText('≈520 kcal')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /estimated carbs 45 g, 520 kcal/ }),
    ).toBeInTheDocument();
  });
});
