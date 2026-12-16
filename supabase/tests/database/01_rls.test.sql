-- pgTAP: Row Level Security and privileges.
-- Run with `npm run db:test` (supabase test db). Everything rolls back.
begin;
select plan(48);

-- Fixtures (as the superuser) ------------------------------------------------
insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a@example.test'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b@example.test');

-- User B owns one row in every table. User A owns nothing yet.
insert into public.user_settings (user_id, glucose_unit)
  values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'mg/dL');
insert into public.insulin_injections (user_id, occurred_at, time_zone)
  values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', now() - interval '1 hour', 'B/Zone');
insert into public.glucose_readings (user_id, occurred_at, time_zone, value, unit)
  values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', now() - interval '1 hour', 'UTC', 100, 'mg/dL');
insert into public.meals (user_id, occurred_at, time_zone, category, description)
  values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', now() - interval '1 hour', 'UTC', 'lunch', 'B meal');

-- anon: no access at all (8) ---------------------------------------------------
select set_config('request.jwt.claims', '', true);
set local role anon;

select throws_ok($$select * from public.user_settings$$,      '42501', null, 'anon cannot select user_settings');
select throws_ok($$select * from public.insulin_injections$$, '42501', null, 'anon cannot select insulin_injections');
select throws_ok($$select * from public.glucose_readings$$,   '42501', null, 'anon cannot select glucose_readings');
select throws_ok($$select * from public.meals$$,              '42501', null, 'anon cannot select meals');

select throws_ok($$insert into public.user_settings (user_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  '42501', null, 'anon cannot insert user_settings');
select throws_ok($$insert into public.insulin_injections (user_id, occurred_at, time_zone) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', now(), 'UTC')$$,
  '42501', null, 'anon cannot insert insulin_injections');
select throws_ok($$insert into public.glucose_readings (user_id, occurred_at, time_zone, value, unit) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', now(), 'UTC', 100, 'mg/dL')$$,
  '42501', null, 'anon cannot insert glucose_readings');
select throws_ok($$insert into public.meals (user_id, occurred_at, time_zone, category, description) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', now(), 'UTC', 'lunch', 'x')$$,
  '42501', null, 'anon cannot insert meals');

reset role;

-- User A cannot see, change or delete user B's rows ----------------------------
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
set local role authenticated;

-- see (4)
select is((select count(*) from public.user_settings),      0::bigint, 'A cannot see B user_settings');
select is((select count(*) from public.insulin_injections), 0::bigint, 'A cannot see B insulin_injections');
select is((select count(*) from public.glucose_readings),   0::bigint, 'A cannot see B glucose_readings');
select is((select count(*) from public.meals),              0::bigint, 'A cannot see B meals');

-- insert as B (4)
select throws_ok($$insert into public.user_settings (user_id) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')$$,
  '42501', null, 'A cannot insert user_settings for B');
select throws_ok($$insert into public.insulin_injections (user_id, occurred_at, time_zone) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', now(), 'UTC')$$,
  '42501', null, 'A cannot insert insulin_injections for B');
select throws_ok($$insert into public.glucose_readings (user_id, occurred_at, time_zone, value, unit) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', now(), 'UTC', 100, 'mg/dL')$$,
  '42501', null, 'A cannot insert glucose_readings for B');
select throws_ok($$insert into public.meals (user_id, occurred_at, time_zone, category, description) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', now(), 'UTC', 'lunch', 'x')$$,
  '42501', null, 'A cannot insert meals for B');

-- update and delete B's rows: silently affect 0 rows under RLS (verified below)
update public.user_settings      set glucose_unit = 'mmol/L'     where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
update public.insulin_injections set time_zone = 'Hacked/Zone'   where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
update public.glucose_readings   set value = 555                 where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
update public.meals              set description = 'hacked'      where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
delete from public.user_settings      where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
delete from public.insulin_injections where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
delete from public.glucose_readings   where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
delete from public.meals              where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

reset role;

-- B's data is untouched (8)
select is((select glucose_unit::text from public.user_settings where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 'mg/dL', 'B user_settings not updated by A');
select is((select time_zone from public.insulin_injections where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 'B/Zone', 'B insulin_injections not updated by A');
select is((select value from public.glucose_readings where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 100.0::numeric, 'B glucose_readings not updated by A');
select is((select description from public.meals where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 'B meal', 'B meals not updated by A');
select is((select count(*) from public.user_settings      where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 1::bigint, 'B user_settings not deleted by A');
select is((select count(*) from public.insulin_injections where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 1::bigint, 'B insulin_injections not deleted by A');
select is((select count(*) from public.glucose_readings   where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 1::bigint, 'B glucose_readings not deleted by A');
select is((select count(*) from public.meals              where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 1::bigint, 'B meals not deleted by A');

-- Owner has full CRUD on their own rows (24) ---------------------------------
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
set local role authenticated;

-- user_settings
select lives_ok($$insert into public.user_settings (glucose_unit) values ('mg/dL')$$, 'owner inserts user_settings (user_id defaults to auth.uid())');
select is((select count(*) from public.user_settings), 1::bigint, 'owner sees own user_settings');
select lives_ok($$update public.user_settings set glucose_unit = 'mmol/L'$$, 'owner updates user_settings');
select is((select glucose_unit::text from public.user_settings), 'mmol/L', 'user_settings update persisted');
select lives_ok($$delete from public.user_settings$$, 'owner deletes user_settings');
select is((select count(*) from public.user_settings), 0::bigint, 'user_settings deleted');

-- insulin_injections
select lives_ok($$insert into public.insulin_injections (occurred_at, time_zone) values (now() - interval '1 hour', 'Africa/Cairo')$$, 'owner inserts insulin_injections');
select is((select count(*) from public.insulin_injections), 1::bigint, 'owner sees own insulin_injections');
select lives_ok($$update public.insulin_injections set time_zone = 'Europe/Berlin'$$, 'owner updates insulin_injections');
select is((select time_zone from public.insulin_injections), 'Europe/Berlin', 'insulin_injections update persisted');
select lives_ok($$delete from public.insulin_injections$$, 'owner deletes insulin_injections');
select is((select count(*) from public.insulin_injections), 0::bigint, 'insulin_injections deleted');

-- glucose_readings
select lives_ok($$insert into public.glucose_readings (occurred_at, time_zone, value, unit) values (now() - interval '1 hour', 'UTC', 142, 'mg/dL')$$, 'owner inserts glucose_readings');
select is((select count(*) from public.glucose_readings), 1::bigint, 'owner sees own glucose_readings');
select lives_ok($$update public.glucose_readings set value = 150$$, 'owner updates glucose_readings');
select is((select value from public.glucose_readings), 150.0::numeric, 'glucose_readings update persisted');
select lives_ok($$delete from public.glucose_readings$$, 'owner deletes glucose_readings');
select is((select count(*) from public.glucose_readings), 0::bigint, 'glucose_readings deleted');

-- meals
select lives_ok($$insert into public.meals (occurred_at, time_zone, category, description) values (now() - interval '1 hour', 'UTC', 'breakfast', 'Oats')$$, 'owner inserts meals');
select is((select count(*) from public.meals), 1::bigint, 'owner sees own meals');
select lives_ok($$update public.meals set description = 'Eggs'$$, 'owner updates meals');
select is((select description from public.meals), 'Eggs', 'meals update persisted');
select lives_ok($$delete from public.meals$$, 'owner deletes meals');
select is((select count(*) from public.meals), 0::bigint, 'meals deleted');

reset role;
select * from finish();
rollback;
