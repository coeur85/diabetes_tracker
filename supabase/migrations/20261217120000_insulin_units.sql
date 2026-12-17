-- Dose per injection, in whole insulin units.
-- Nullable so injections logged before this column existed stay valid, and so the
-- currently deployed app (which does not send units) keeps working until the new
-- Worker is live. The app requires units for every new or edited injection.
alter table public.insulin_injections
  add column units smallint,
  add constraint insulin_injections_units_range check (units between 1 and 100);
