-- pgTAP: trigger behaviour (occurred_at window, immutable columns, updated_at).
begin;
select plan(20);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a@example.test'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b@example.test');
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
set local role authenticated;

-- occurred_at window (6) ----------------------------------------------------------
select throws_ok($$insert into public.insulin_injections (occurred_at, time_zone) values (now() + interval '1 hour', 'UTC')$$, '23514', 'occurred_at cannot be in the future', 'future insulin rejected');
select throws_ok($$insert into public.glucose_readings (occurred_at, time_zone, value, unit) values (now() + interval '1 hour', 'UTC', 100, 'mg/dL')$$, '23514', 'occurred_at cannot be in the future', 'future glucose rejected');
select throws_ok($$insert into public.meals (occurred_at, time_zone, category, description) values (now() + interval '1 hour', 'UTC', 'lunch', 'x')$$, '23514', 'occurred_at cannot be in the future', 'future meal rejected');
select lives_ok($$insert into public.insulin_injections (occurred_at, time_zone) values (now() + interval '5 minutes', 'UTC')$$, '5 minutes ahead (clock skew) is tolerated');
select throws_ok($$insert into public.insulin_injections (occurred_at, time_zone) values (timestamptz '1999-12-31 23:00+00', 'UTC')$$, '23514', 'occurred_at cannot be before 2000-01-01', 'occurred_at before 2000 rejected');
select throws_ok($$update public.insulin_injections set occurred_at = now() + interval '1 hour'$$, '23514', 'occurred_at cannot be in the future', 'updating occurred_at into the future is rejected');

-- created_at / user_id immutable, updated_at bumped (12) --------------------------
-- Rows are inserted with an old created_at/updated_at so that the bump is visible
-- (now() is constant inside a transaction).
insert into public.user_settings (glucose_unit, created_at, updated_at)
  values ('mg/dL', '2020-01-01 00:00+00', '2020-01-01 00:00+00');
insert into public.insulin_injections (id, occurred_at, time_zone, created_at, updated_at)
  values ('11111111-1111-1111-1111-111111111111', now() - interval '1 hour', 'UTC', '2020-01-01 00:00+00', '2020-01-01 00:00+00');
insert into public.glucose_readings (id, occurred_at, time_zone, value, unit, created_at, updated_at)
  values ('22222222-2222-2222-2222-222222222222', now() - interval '1 hour', 'UTC', 100, 'mg/dL', '2020-01-01 00:00+00', '2020-01-01 00:00+00');
insert into public.meals (id, occurred_at, time_zone, category, description, created_at, updated_at)
  values ('33333333-3333-3333-3333-333333333333', now() - interval '1 hour', 'UTC', 'lunch', 'Rice', '2020-01-01 00:00+00', '2020-01-01 00:00+00');

-- Try to tamper with created_at, updated_at and user_id while editing.
update public.user_settings      set glucose_unit = 'mmol/L', created_at = '2001-01-01 00:00+00', updated_at = '2001-01-01 00:00+00', user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
update public.insulin_injections set time_zone = 'Africa/Cairo', created_at = '2001-01-01 00:00+00', updated_at = '2001-01-01 00:00+00', user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
update public.glucose_readings   set value = 120, created_at = '2001-01-01 00:00+00', updated_at = '2001-01-01 00:00+00', user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
update public.meals              set description = 'Pasta', created_at = '2001-01-01 00:00+00', updated_at = '2001-01-01 00:00+00', user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

select is((select created_at from public.user_settings),      '2020-01-01 00:00+00'::timestamptz, 'user_settings.created_at is immutable');
select is((select user_id    from public.user_settings),      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, 'user_settings.user_id is immutable');
select is((select updated_at from public.user_settings),      now(), 'user_settings.updated_at is set by the trigger');
select is((select created_at from public.insulin_injections where id = '11111111-1111-1111-1111-111111111111'), '2020-01-01 00:00+00'::timestamptz, 'insulin_injections.created_at is immutable');
select is((select user_id    from public.insulin_injections where id = '11111111-1111-1111-1111-111111111111'), 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, 'insulin_injections.user_id is immutable');
select is((select updated_at from public.insulin_injections where id = '11111111-1111-1111-1111-111111111111'), now(), 'insulin_injections.updated_at is set by the trigger');
select is((select created_at from public.glucose_readings where id = '22222222-2222-2222-2222-222222222222'), '2020-01-01 00:00+00'::timestamptz, 'glucose_readings.created_at is immutable');
select is((select user_id    from public.glucose_readings where id = '22222222-2222-2222-2222-222222222222'), 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, 'glucose_readings.user_id is immutable');
select is((select updated_at from public.glucose_readings where id = '22222222-2222-2222-2222-222222222222'), now(), 'glucose_readings.updated_at is set by the trigger');
select is((select created_at from public.meals where id = '33333333-3333-3333-3333-333333333333'), '2020-01-01 00:00+00'::timestamptz, 'meals.created_at is immutable');
select is((select user_id    from public.meals where id = '33333333-3333-3333-3333-333333333333'), 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, 'meals.user_id is immutable');
select is((select updated_at from public.meals where id = '33333333-3333-3333-3333-333333333333'), now(), 'meals.updated_at is set by the trigger');

-- Trigger functions are not callable by API roles (2) -----------------------------
select is(has_function_privilege('authenticated', 'public.tg_set_updated_at()', 'execute'), false, 'authenticated cannot execute tg_set_updated_at');
select is(has_function_privilege('authenticated', 'public.tg_validate_occurred_at()', 'execute'), false, 'authenticated cannot execute tg_validate_occurred_at');

reset role;
select * from finish();
rollback;
