-- pgTAP: CHECK constraints, NOT NULL and enum validation.
-- SQLSTATEs: 23514 check_violation, 23502 not_null_violation,
-- 22P02 invalid_text_representation (bad enum), 22003 numeric_value_out_of_range.
begin;
select plan(51);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a@example.test');
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
set local role authenticated;

-- Glucose: range, unit and integer rules (12) -----------------------------------
select lives_ok($$insert into public.glucose_readings (occurred_at, time_zone, value, unit) values (now() - interval '1 hour', 'UTC', 100, 'mg/dL')$$, 'mg/dL 100 is accepted');
select throws_ok($$insert into public.glucose_readings (occurred_at, time_zone, value, unit) values (now() - interval '1 hour', 'UTC', 9, 'mg/dL')$$, '23514', null, 'mg/dL 9 is below range');
select throws_ok($$insert into public.glucose_readings (occurred_at, time_zone, value, unit) values (now() - interval '1 hour', 'UTC', 1001, 'mg/dL')$$, '23514', null, 'mg/dL 1001 is above range');
select throws_ok($$insert into public.glucose_readings (occurred_at, time_zone, value, unit) values (now() - interval '1 hour', 'UTC', 100.5, 'mg/dL')$$, '23514', null, 'mg/dL must be a whole number');
select throws_ok($$insert into public.glucose_readings (occurred_at, time_zone, value, unit) values (now() - interval '1 hour', 'UTC', 0.4, 'mmol/L')$$, '23514', null, 'mmol/L 0.4 is below range');
select throws_ok($$insert into public.glucose_readings (occurred_at, time_zone, value, unit) values (now() - interval '1 hour', 'UTC', 55.6, 'mmol/L')$$, '23514', null, 'mmol/L 55.6 is above range');
select lives_ok($$insert into public.glucose_readings (occurred_at, time_zone, value, unit) values (now() - interval '1 hour', 'UTC', 5.5, 'mmol/L')$$, 'mmol/L 5.5 is accepted');
select lives_ok($$insert into public.glucose_readings (occurred_at, time_zone, value, unit) values (now() - interval '1 hour', 'UTC', 0.5, 'mmol/L')$$, 'mmol/L lower bound 0.5 is accepted');
select lives_ok($$insert into public.glucose_readings (occurred_at, time_zone, value, unit) values (now() - interval '1 hour', 'UTC', 55.5, 'mmol/L')$$, 'mmol/L upper bound 55.5 is accepted');
select throws_ok($$insert into public.glucose_readings (occurred_at, time_zone, value, unit) values (now() - interval '1 hour', 'UTC', 100, 'mg/dl')$$, '22P02', null, 'unknown unit (wrong case) is rejected by the enum');
select throws_ok($$insert into public.glucose_readings (occurred_at, time_zone, value) values (now() - interval '1 hour', 'UTC', 100)$$, '23502', null, 'unit is required');
select throws_ok($$insert into public.glucose_readings (occurred_at, time_zone, value, unit) values (now() - interval '1 hour', 'UTC', 10000, 'mg/dL')$$, '22003', null, 'values beyond numeric(5,1) overflow');

-- Meals: description length and category enum (7) ---------------------------------
select lives_ok($$insert into public.meals (occurred_at, time_zone, category, description) values (now() - interval '1 hour', 'UTC', 'fourth_meal', 'Toast')$$, 'valid meal is accepted');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description) values (now() - interval '1 hour', 'UTC', 'lunch', '')$$, '23514', null, 'empty description is rejected');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description) values (now() - interval '1 hour', 'UTC', 'lunch', '    ')$$, '23514', null, 'whitespace-only description is rejected');
select lives_ok($$insert into public.meals (occurred_at, time_zone, category, description) values (now() - interval '1 hour', 'UTC', 'lunch', repeat('x', 500))$$, '500-character description is accepted');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description) values (now() - interval '1 hour', 'UTC', 'lunch', repeat('x', 501))$$, '23514', null, '501-character description is rejected');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description) values (now() - interval '1 hour', 'UTC', 'brunch', 'x')$$, '22P02', null, 'unknown meal category is rejected');
select throws_ok($$insert into public.meals (occurred_at, time_zone, description) values (now() - interval '1 hour', 'UTC', 'x')$$, '23502', null, 'meal category is required');

-- Insulin units: whole numbers 1-100, nullable for injections logged before units existed (7)
select lives_ok($$insert into public.insulin_injections (occurred_at, time_zone, units) values (now() - interval '1 hour', 'UTC', 1)$$, 'insulin 1 unit is accepted');
select lives_ok($$insert into public.insulin_injections (occurred_at, time_zone, units) values (now() - interval '1 hour', 'UTC', 100)$$, 'insulin 100 units is accepted');
select lives_ok($$insert into public.insulin_injections (occurred_at, time_zone) values (now() - interval '1 hour', 'UTC')$$, 'insulin without units is accepted (older injections)');
select throws_ok($$insert into public.insulin_injections (occurred_at, time_zone, units) values (now() - interval '1 hour', 'UTC', 0)$$, '23514', null, 'insulin 0 units is rejected');
select throws_ok($$insert into public.insulin_injections (occurred_at, time_zone, units) values (now() - interval '1 hour', 'UTC', 101)$$, '23514', null, 'insulin 101 units is rejected');
select throws_ok($$insert into public.insulin_injections (occurred_at, time_zone, units) values (now() - interval '1 hour', 'UTC', -5)$$, '23514', null, 'negative insulin units are rejected');
select throws_ok($$insert into public.insulin_injections (occurred_at, time_zone, units) values (now() - interval '1 hour', 'UTC', '2.5')$$, '22P02', null, 'fractional insulin units are rejected');

-- Meal nutrition: gram and kcal ranges, source enum and source/value pairing (16) ---
select lives_ok($$insert into public.meals (occurred_at, time_zone, category, description, carbs_g, protein_g, fat_g, kcal, nutrition_source) values (now() - interval '1 hour', 'UTC', 'lunch', 'x', 0, 0, 0, 0, 'manual')$$, 'nutrition lower bounds 0 are accepted');
select lives_ok($$insert into public.meals (occurred_at, time_zone, category, description, carbs_g, protein_g, fat_g, kcal, nutrition_source) values (now() - interval '1 hour', 'UTC', 'lunch', 'x', 1000, 1000, 1000, 10000, 'estimated')$$, 'nutrition upper bounds 1000 g / 10000 kcal are accepted');
select lives_ok($$insert into public.meals (occurred_at, time_zone, category, description, carbs_g, nutrition_source) values (now() - interval '1 hour', 'UTC', 'lunch', 'x', 42.5, 'manual')$$, 'partial nutrition values with a source are accepted');
select lives_ok($$insert into public.meals (occurred_at, time_zone, category, description) values (now() - interval '1 hour', 'UTC', 'lunch', 'x')$$, 'meal without nutrition is accepted (older meals)');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description, carbs_g, nutrition_source) values (now() - interval '1 hour', 'UTC', 'lunch', 'x', -0.1, 'manual')$$, '23514', null, 'negative carbs grams are rejected');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description, carbs_g, nutrition_source) values (now() - interval '1 hour', 'UTC', 'lunch', 'x', 1000.1, 'manual')$$, '23514', null, 'carbs above 1000 g is rejected');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description, protein_g, nutrition_source) values (now() - interval '1 hour', 'UTC', 'lunch', 'x', -0.1, 'manual')$$, '23514', null, 'negative protein grams are rejected');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description, protein_g, nutrition_source) values (now() - interval '1 hour', 'UTC', 'lunch', 'x', 1000.1, 'manual')$$, '23514', null, 'protein above 1000 g is rejected');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description, fat_g, nutrition_source) values (now() - interval '1 hour', 'UTC', 'lunch', 'x', -0.1, 'manual')$$, '23514', null, 'negative fat grams are rejected');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description, fat_g, nutrition_source) values (now() - interval '1 hour', 'UTC', 'lunch', 'x', 1000.1, 'manual')$$, '23514', null, 'fat above 1000 g is rejected');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description, kcal, nutrition_source) values (now() - interval '1 hour', 'UTC', 'lunch', 'x', -1, 'manual')$$, '23514', null, 'negative kcal is rejected');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description, kcal, nutrition_source) values (now() - interval '1 hour', 'UTC', 'lunch', 'x', 10001, 'manual')$$, '23514', null, 'kcal above 10000 is rejected');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description, carbs_g, nutrition_source) values (now() - interval '1 hour', 'UTC', 'lunch', 'x', 10, 'guess')$$, '22P02', null, 'unknown nutrition_source is rejected by the enum');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description, nutrition_source) values (now() - interval '1 hour', 'UTC', 'lunch', 'x', 'manual')$$, '23514', null, 'nutrition_source without values is rejected');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description, kcal) values (now() - interval '1 hour', 'UTC', 'lunch', 'x', 200)$$, '23514', null, 'nutrition values without a source are rejected');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description, carbs_g, nutrition_source) values (now() - interval '1 hour', 'UTC', 'lunch', 'x', 100000, 'manual')$$, '22003', null, 'grams beyond numeric(5,1) overflow');

-- time_zone must not be blank or too long (5) --------------------------------------
select throws_ok($$insert into public.insulin_injections (occurred_at, time_zone) values (now() - interval '1 hour', '')$$, '23514', null, 'empty time_zone rejected (insulin)');
select throws_ok($$insert into public.insulin_injections (occurred_at, time_zone) values (now() - interval '1 hour', '   ')$$, '23514', null, 'blank time_zone rejected (insulin)');
select throws_ok($$insert into public.insulin_injections (occurred_at, time_zone) values (now() - interval '1 hour', repeat('z', 65))$$, '23514', null, '65-character time_zone rejected (insulin)');
select throws_ok($$insert into public.glucose_readings (occurred_at, time_zone, value, unit) values (now() - interval '1 hour', '  ', 100, 'mg/dL')$$, '23514', null, 'blank time_zone rejected (glucose)');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description) values (now() - interval '1 hour', '', 'lunch', 'x')$$, '23514', null, 'empty time_zone rejected (meals)');

-- saved dashboard period: rolling options only, never a custom range (4) -----------
select lives_ok($$insert into public.user_settings (glucose_unit) values ('mg/dL')$$, 'settings without a dashboard period are accepted (currently deployed app)');
select is((select dashboard_period::text from public.user_settings), null, 'dashboard_period defaults to null');
select is(enum_range(null::public.dashboard_period)::text, '{24h,36h,2d,1w}', 'dashboard_period has exactly the rolling options');
select throws_ok($$update public.user_settings set dashboard_period = 'custom'$$, '22P02', null, 'a custom dashboard period is rejected by the enum');

reset role;
select * from finish();
rollback;
