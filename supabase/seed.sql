-- ============================================================================
-- seed.sql — local development only. Creates two accounts:
--   admin@dhr.local      / LocalAdmin123!   (role: admin)
--   developer@dhr.local  / LocalDev123!     (role: super_admin — hidden from admins)
-- Run automatically by `supabase db reset`. Do NOT run against production —
-- use the in-app "Add Employee" flow for real accounts instead, and promote
-- your production super_admin by hand (see 0003_super_admin.sql).
-- These passwords are committed to git and are therefore public — they are
-- NOT the same as your production credentials, and must never be.
-- ============================================================================
do $$
declare
  v_user_id uuid;
begin
  if exists (select 1 from auth.users where email = 'admin@dhr.local') then
    raise notice 'Seed admin already exists, skipping.';
    return;
  end if;

  v_user_id := gen_random_uuid();

  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token
  ) values (
    v_user_id,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'admin@dhr.local',
    crypt('LocalAdmin123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"System Admin","role":"admin"}',
    now(),
    now(),
    '',
    ''
  );

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, created_at, updated_at
  ) values (
    gen_random_uuid(),
    v_user_id,
    v_user_id::text,
    jsonb_build_object('sub', v_user_id::text, 'email', 'admin@dhr.local'),
    'email',
    now(),
    now()
  );
end $$;

-- ----------------------------------------------------------------------------
-- super_admin — the programmer's monitoring account. Invisible to the admin
-- above. Created here by direct SQL because handle_new_user() refuses to
-- provision this role for anything coming from the app.
-- ----------------------------------------------------------------------------
do $$
declare
  v_user_id uuid;
begin
  if exists (select 1 from auth.users where email = 'developer@dhr.local') then
    raise notice 'Seed super admin already exists, skipping.';
    return;
  end if;

  v_user_id := gen_random_uuid();

  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token
  ) values (
    v_user_id,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'developer@dhr.local',
    crypt('LocalDev123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"System Developer","role":"super_admin"}',
    now(),
    now(),
    '',
    ''
  );

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, created_at, updated_at
  ) values (
    gen_random_uuid(),
    v_user_id,
    v_user_id::text,
    jsonb_build_object('sub', v_user_id::text, 'email', 'developer@dhr.local'),
    'email',
    now(),
    now()
  );
end $$;
