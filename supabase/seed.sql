-- LOCAL / CI ONLY. This file runs on `supabase db reset` / `supabase start`
-- against the local Docker database. It is NEVER run against a remote project
-- (`supabase db push` applies migrations only). Do not put real credentials here.

-- E2E test user for Playwright: e2e@example.test
do $$
declare
  e2e_id uuid := 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', e2e_id, 'authenticated', 'authenticated',
    'e2e@example.test',
    extensions.crypt('E2e-Local-Only-Passw0rd!', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(),
    '', '', '', ''
  ) on conflict (id) do nothing;

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), e2e_id, e2e_id::text,
    jsonb_build_object('sub', e2e_id::text, 'email', 'e2e@example.test', 'email_verified', true),
    'email', now(), now(), now()
  ) on conflict do nothing;
end
$$;
