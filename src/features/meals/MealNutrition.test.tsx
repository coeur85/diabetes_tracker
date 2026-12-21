import { render, screen } from '@testing-library/react';
import { MealNutrition } from './MealNutrition';
import { nutritionLabel } from './schema';

const none = { carbs_g: null, protein_g: null, fat_g: null, kcal: null, nutrition_source: null };

describe('MealNutrition', () => {
  it('renders nothing when no value is set', () => {
    const { container } = render(<MealNutrition meal={none} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows only the set values', () => {
    render(
      <MealNutrition meal={{ ...none, carbs_g: 45, kcal: 520, nutrition_source: 'manual' }} />,
    );
    expect(screen.getByText('45 g')).toBeInTheDocument();
    expect(screen.getByText('520 kcal')).toBeInTheDocument();
    expect(screen.queryByText('Estimated')).not.toBeInTheDocument();
  });

  it('marks estimated values with an approximation sign and hidden text', () => {
    render(<MealNutrition meal={{ ...none, fat_g: 12.5, nutrition_source: 'estimated' }} />);
    expect(screen.getByText('≈12.5 g')).toBeInTheDocument();
    expect(screen.getAllByText('Estimated')).toHaveLength(1);
  });
});

describe('nutritionLabel', () => {
  it('describes the values, or is empty', () => {
    expect(nutritionLabel(none)).toBe('');
    expect(
      nutritionLabel({
        carbs_g: 45,
        protein_g: 20,
        fat_g: 12,
        kcal: 520,
        nutrition_source: 'estimated',
      }),
    ).toBe('estimated carbs 45 g, protein 20 g, fat 12 g, 520 kcal');
  });
});
