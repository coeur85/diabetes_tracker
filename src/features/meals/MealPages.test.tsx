import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { combineDateTime, currentTimeZone } from '../../lib/datetime';
import { renderRoutes } from '../../test-utils';
import MealEditPage from './MealEditPage';
import MealListPage from './MealListPage';
import MealNewPage from './MealNewPage';

const mocks = vi.hoisted(() => ({
  listMeals: vi.fn(),
  getMeal: vi.fn(),
  createMeal: vi.fn(),
  updateMeal: vi.fn(),
  removeMeal: vi.fn(),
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
    expect(mocks.updateMeal).toHaveBeenCalledWith('m1', {
      occurred_at: '2025-03-10T05:30:00.000Z',
      time_zone: 'Asia/Tokyo',
      category: 'snack',
      description: 'Apple',
      carbs_g: null,
      protein_g: null,
      fat_g: null,
      kcal: null,
      nutrition_source: null,
    });
    expect(await screen.findByText('Meal updated')).toBeInTheDocument();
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
        },
      ],
      nextCursor: null,
    });
    renderRoutes(routes, '/meals');
    expect(await screen.findByText('Fourth meal')).toBeInTheDocument();
    expect(screen.getByText('Toast')).toBeInTheDocument();
  });
});
