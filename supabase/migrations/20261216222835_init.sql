-- Diabetes tracker: initial schema, triggers and Row Level Security.
-- Single-user app: every row belongs to one auth user, and the database
-- (not the client) is the authoritative validator.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.glucose_unit  as enum ('mg/dL', 'mmol/L');
create type public.meal_category as enum ('breakfast', 'lunch', 'dinner', 'snack', 'fourth_meal');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- One row per user. Only decides the default unit for NEW readings.
create table public.user_settings (
  user_id      uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  glucose_unit public.glucose_unit not null default 'mg/dL',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.insulin_injections (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  occurred_at timestamptz not null,   -- date + time entered by the user
  time_zone   text not null,          -- IANA zone at entry time, e.g. 'Africa/Cairo'
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint insulin_injections_time_zone_length check (char_length(btrim(time_zone)) between 1 and 64)
);

create table public.glucose_readings (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  occurred_at timestamptz not null,
  time_zone   text not null,
  value       numeric(5,1) not null,
  unit        public.glucose_unit not null,   -- stored PER RECORD, never converted
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint glucose_readings_time_zone_length check (char_length(btrim(time_zone)) between 1 and 64),
  -- mg/dL: whole numbers 10..1000. mmol/L: 0.5..55.5 (one decimal via numeric(5,1)).
  constraint glucose_value_range check (
    (unit = 'mg/dL'  and value between 10 and 1000 and value = trunc(value)) or
    (unit = 'mmol/L' and value between 0.5 and 55.5)
  )
);

create table public.meals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  occurred_at timestamptz not null,
  time_zone   text not null,
  category    public.meal_category not null,
  description text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint meals_time_zone_length check (char_length(btrim(time_zone)) between 1 and 64),
  constraint meals_description_length check (char_length(btrim(description)) between 1 and 500)
);

-- ---------------------------------------------------------------------------
-- Indexes: every query is "this user's records, newest first" or a time range.
-- ---------------------------------------------------------------------------
create index insulin_injections_user_occurred_idx on public.insulin_injections (user_id, occurred_at desc);
create index glucose_readings_user_occurred_idx   on public.glucose_readings   (user_id, occurred_at desc);
create index meals_user_occurred_idx              on public.meals              (user_id, occurred_at desc);

-- ---------------------------------------------------------------------------
-- Trigger functions (security invoker, fixed search_path, fully-qualified names)
-- ---------------------------------------------------------------------------

-- Before UPDATE: bump updated_at and keep ownership/creation time immutable.
create function public.tg_set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  new.created_at := old.created_at;
  new.user_id    := old.user_id;
  return new;
end;
$$;

-- Before INSERT/UPDATE: reject future or implausibly old occurred_at.
-- A trigger rather than a CHECK, because now() is not immutable.
create function public.tg_validate_occurred_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.occurred_at > pg_catalog.now() + interval '10 minutes' then
    raise exception 'occurred_at cannot be in the future'
      using errcode = 'check_violation', hint = 'occurred_at_future';
  end if;
  if new.occurred_at < timestamptz '2000-01-01 00:00:00+00' then
    raise exception 'occurred_at cannot be before 2000-01-01'
      using errcode = 'check_violation', hint = 'occurred_at_too_old';
  end if;
  return new;
end;
$$;

-- Trigger functions must not be callable by API roles. (Trigger execution does
-- not need EXECUTE on the caller, only on the trigger creator.)
revoke execute on function public.tg_set_updated_at()       from public, anon, authenticated;
revoke execute on function public.tg_validate_occurred_at() from public, anon, authenticated;

create trigger user_settings_set_updated_at
  before update on public.user_settings
  for each row execute function public.tg_set_updated_at();

create trigger insulin_injections_set_updated_at
  before update on public.insulin_injections
  for each row execute function public.tg_set_updated_at();
create trigger insulin_injections_validate_occurred_at
  before insert or update on public.insulin_injections
  for each row execute function public.tg_validate_occurred_at();

create trigger glucose_readings_set_updated_at
  before update on public.glucose_readings
  for each row execute function public.tg_set_updated_at();
create trigger glucose_readings_validate_occurred_at
  before insert or update on public.glucose_readings
  for each row execute function public.tg_validate_occurred_at();

create trigger meals_set_updated_at
  before update on public.meals
  for each row execute function public.tg_set_updated_at();
create trigger meals_validate_occurred_at
  before insert or update on public.meals
  for each row execute function public.tg_validate_occurred_at();

-- ---------------------------------------------------------------------------
-- Privileges: anon gets nothing; authenticated gets CRUD (further limited by RLS).
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;
grant select, insert, update, delete on
  public.user_settings,
  public.insulin_injections,
  public.glucose_readings,
  public.meals
to authenticated;

-- Future tables created by the migration role are not exposed to anon either.
alter default privileges in schema public revoke all on tables from anon;

-- ---------------------------------------------------------------------------
-- Row Level Security: owner-only access, one policy per operation.
-- (select auth.uid()) lets Postgres evaluate it once per statement.
-- ---------------------------------------------------------------------------
alter table public.user_settings      enable row level security;
alter table public.insulin_injections enable row level security;
alter table public.glucose_readings   enable row level security;
alter table public.meals              enable row level security;

-- user_settings
create policy user_settings_select on public.user_settings for select to authenticated
  using ((select auth.uid()) = user_id);
create policy user_settings_insert on public.user_settings for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy user_settings_update on public.user_settings for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy user_settings_delete on public.user_settings for delete to authenticated
  using ((select auth.uid()) = user_id);

-- insulin_injections
create policy insulin_injections_select on public.insulin_injections for select to authenticated
  using ((select auth.uid()) = user_id);
create policy insulin_injections_insert on public.insulin_injections for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy insulin_injections_update on public.insulin_injections for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy insulin_injections_delete on public.insulin_injections for delete to authenticated
  using ((select auth.uid()) = user_id);

-- glucose_readings
create policy glucose_readings_select on public.glucose_readings for select to authenticated
  using ((select auth.uid()) = user_id);
create policy glucose_readings_insert on public.glucose_readings for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy glucose_readings_update on public.glucose_readings for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy glucose_readings_delete on public.glucose_readings for delete to authenticated
  using ((select auth.uid()) = user_id);

-- meals
create policy meals_select on public.meals for select to authenticated
  using ((select auth.uid()) = user_id);
create policy meals_insert on public.meals for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy meals_update on public.meals for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy meals_delete on public.meals for delete to authenticated
  using ((select auth.uid()) = user_id);
