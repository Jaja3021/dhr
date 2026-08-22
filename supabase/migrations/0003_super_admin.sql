-- ============================================================================
-- 0003_super_admin.sql
-- The hidden 'super_admin' tier (the programmer/owner account).
--
-- Rules this migration enforces, at the database level:
--   1. A super_admin can do everything an admin can, plus see super_admin rows.
--   2. A regular admin cannot SEE a super_admin — not in profiles, not in
--      attendance, not in the audit log, not in the daily roster.
--   3. A regular admin cannot UPDATE a super_admin, and cannot grant the
--      super_admin role to anyone (including themselves).
--   4. The role can only be granted by direct SQL (Supabase SQL editor /
--      seed), where there is no auth.uid() — never through the app.
--
-- IMPORTANT: RLS does not apply to the service-role key. Anyone with the
-- Supabase dashboard or SUPABASE_SERVICE_ROLE_KEY bypasses all of this. This
-- hides the account from admins using the application, nothing more.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- HELPER FUNCTIONS
-- ----------------------------------------------------------------------------

-- is_active_admin() now answers "may this user use the admin area?" and is
-- true for BOTH tiers, so every existing gate (policies, RPCs, roster,
-- middleware) keeps working for a super_admin with no other change.
create or replace function is_active_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles
    where id = auth.uid()
      and role in ('admin', 'super_admin')
      and status = 'active'
  )
$$;

-- "Is the CURRENT user a super admin?" — the privilege check.
create or replace function is_super_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles
    where id = auth.uid() and role = 'super_admin' and status = 'active'
  )
$$;

-- "Is THIS row's owner a super admin?" — the concealment check. Security
-- definer so it can look past the very RLS policies that call it. Returns
-- false for a null id (attendance_logs.performed_by is nullable).
create or replace function is_super_admin_user(p_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles where id = p_id and role = 'super_admin'
  )
$$;

-- ----------------------------------------------------------------------------
-- PROFILES — hide super_admin rows from regular admins
-- ----------------------------------------------------------------------------
drop policy if exists profiles_select on profiles;
create policy profiles_select on profiles for select to authenticated
  using (
    id = auth.uid()
    or (is_active_admin() and (role <> 'super_admin' or is_super_admin()))
  );

-- Same predicate on update: a regular admin cannot modify a super_admin row
-- (USING), and cannot promote anyone to super_admin (WITH CHECK).
drop policy if exists profiles_update_admin on profiles;
create policy profiles_update_admin on profiles for update to authenticated
  using ( is_active_admin() and (role <> 'super_admin' or is_super_admin()) )
  with check ( is_active_admin() and (role <> 'super_admin' or is_super_admin()) );

-- ----------------------------------------------------------------------------
-- ATTENDANCE — a super_admin's own rows are invisible to regular admins
-- ----------------------------------------------------------------------------
drop policy if exists attendance_select_admin on attendance;
create policy attendance_select_admin on attendance for select to authenticated
  using (
    is_active_admin()
    and (is_super_admin() or not is_super_admin_user(user_id))
  );

-- ----------------------------------------------------------------------------
-- ATTENDANCE_LOGS — the audit trail
--
-- Two ways a super_admin can appear in a log row: as the subject (user_id) or
-- as the actor (performed_by, e.g. correcting someone's attendance). Both are
-- filtered out for a regular admin, so admin-visible history reads as though
-- the super_admin never touched anything.
-- ----------------------------------------------------------------------------
drop policy if exists logs_select_admin on attendance_logs;
create policy logs_select_admin on attendance_logs for select to authenticated
  using (
    is_active_admin()
    and (
      is_super_admin()
      or (not is_super_admin_user(user_id) and not is_super_admin_user(performed_by))
    )
  );

-- ----------------------------------------------------------------------------
-- COLUMN GUARD — extends the 0001 trigger with super_admin rules
-- ----------------------------------------------------------------------------
create or replace function guard_profile_self_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- No auth.uid() means this is direct SQL (Supabase SQL editor, seed,
  -- migration) rather than a request from the app. That is the ONLY sanctioned
  -- way to grant super_admin, so skip the app-level rules entirely.
  if auth.uid() is null then
    return new;
  end if;

  -- Touching a super_admin row, or granting the role, requires being one.
  -- Phrased as "not found" so a regular admin probing ids learns nothing.
  if (old.role = 'super_admin' or new.role = 'super_admin') and not is_super_admin() then
    raise exception 'Employee not found';
  end if;

  if not is_active_admin() then
    if new.role <> old.role or new.status <> old.status
       or new.email <> old.email or new.id <> old.id
       or new.employee_code is distinct from old.employee_code then
      raise exception 'You may only change your own display name';
    end if;
  end if;

  if new.id = auth.uid() and (new.role <> old.role or new.status <> old.status) then
    raise exception 'You cannot change your own role or status';
  end if;

  -- Last-active-admin protection. A super_admin counts as an admin here, so
  -- the org is never stranded and the check can't be used to infer that a
  -- hidden account exists.
  if old.role in ('admin', 'super_admin') and old.status = 'active'
     and (new.role not in ('admin', 'super_admin') or new.status <> 'active')
     and (
       select count(*) from profiles
       where role in ('admin', 'super_admin') and status = 'active' and id <> old.id
     ) = 0 then
    raise exception 'Cannot disable or demote the last active admin';
  end if;

  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- PROVISIONING GUARD — super_admin can never be created through the app
--
-- handle_new_user() trusts raw_user_meta_data.role, which is set by the
-- service-role createUser call in features/employees/actions.ts. Downgrade any
-- attempt to request super_admin from there; a direct SQL insert (seed, where
-- auth.uid() is null) is still allowed through.
-- ----------------------------------------------------------------------------
create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_role user_role := coalesce((new.raw_user_meta_data->>'role')::user_role, 'employee');
begin
  if v_role = 'super_admin' and auth.uid() is not null then
    v_role := 'employee';
  end if;

  insert into profiles (id, email, full_name, role, must_change_password)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    v_role,
    coalesce((new.raw_user_meta_data->>'must_change_password')::boolean, false)
  );
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- DAILY ROSTER — security definer, so it bypasses RLS and needs its own filter
--
-- A super_admin monitors rather than clocks in, so the account is simply not
-- part of the roster for anyone. Without this the row would show up as
-- "absent" every single day and give the account away immediately.
-- ----------------------------------------------------------------------------
create or replace function fn_daily_roster(p_date date)
returns table (
  user_id uuid,
  full_name text,
  email text,
  employee_code text,
  attendance_id uuid,
  time_in timestamptz,
  time_out timestamptz,
  total_minutes int,
  status text
)
language sql stable security definer set search_path = public as $$
  select
    p.id,
    p.full_name,
    p.email,
    p.employee_code,
    a.id,
    a.time_in,
    a.time_out,
    a.total_minutes,
    coalesce(a.status::text, 'absent')
  from profiles p
  left join attendance a on a.user_id = p.id and a.work_date = p_date
  where p.status = 'active'
    and p.role <> 'super_admin'
  order by p.full_name;
$$;

revoke all on function fn_daily_roster(date) from public, authenticated, anon;

-- ----------------------------------------------------------------------------
-- BOOTSTRAP
--
-- The app cannot create a super_admin by design. To promote your account, run
-- this once in the Supabase SQL editor (Database > SQL Editor) after signing
-- up normally. Left commented so no real email is committed to the repo:
--
--   update profiles set role = 'super_admin' where email = 'you@example.com';
--
-- The local dev account (super@admin.com) is created by supabase/seed.sql.
-- ----------------------------------------------------------------------------
