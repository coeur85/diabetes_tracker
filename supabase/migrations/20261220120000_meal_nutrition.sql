-- Estimated or hand-entered nutrition for a meal: carbohydrate, protein and fat in grams
-- (one decimal place) and energy in whole kcal.
-- All columns are nullable so existing meals stay valid, and so the currently deployed app
-- (which does not send them) keeps working until the new Worker is live. Existing grants and
-- RLS policies are table-level and already cover the new columns.
create type public.nutrition_source as enum ('estimated', 'manual');

alter table public.meals
  add column carbs_g numeric(5,1),
  add column protein_g numeric(5,1),
  add column fat_g numeric(5,1),
  add column kcal integer,
  -- How the values were produced; set exactly when at least one value is set.
  add column nutrition_source public.nutrition_source,
  add constraint meals_carbs_g_range check (carbs_g between 0 and 1000),
  add constraint meals_protein_g_range check (protein_g between 0 and 1000),
  add constraint meals_fat_g_range check (fat_g between 0 and 1000),
  add constraint meals_kcal_range check (kcal between 0 and 10000),
  add constraint meals_nutrition_source_matches check (
    (nutrition_source is null) = (carbs_g is null and protein_g is null and fat_g is null and kcal is null)
  );
