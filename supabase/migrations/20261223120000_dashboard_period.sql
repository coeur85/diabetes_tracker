-- The dashboard period last chosen, so it follows the account across devices and app restarts.
-- The enum has only the rolling options: a custom From-To range is deliberately not saved.
-- Nullable (null = the app's default), so existing rows stay valid and the currently deployed app
-- (which does not send it) keeps working until the new Worker is live. Existing grants and RLS
-- policies are table-level and already cover the new column.
create type public.dashboard_period as enum ('24h', '36h', '2d', '1w');

alter table public.user_settings
  add column dashboard_period public.dashboard_period;
