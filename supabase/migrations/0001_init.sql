-- ============================================================================
-- 0001_init.sql
-- Attendance Management System — foundation schema
-- Enums, profiles, attendance, attendance_logs, RLS, write RPCs, triggers.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- ENUMS
-- ----------------------------------------------------------------------------
create type user_role as enum ('admin', 'employee');
create type account_status as enum ('active', 'disabled');
create type attendance_status as enum ('working', 'completed', 'incomplete');

-- ----------------------------------------------------------------------------
-- updated_at trigger helper
-- ----------------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- app_settings (single row config, used lightly in MVP, ready for later)
-- ----------------------------------------------------------------------------
create table app_settings (
  id boolean primary key default true constraint single_row check (id),
  timezone text not null default 'Asia/Manila',
  work_start_time time not null default '08:00',
  grace_minutes int not null default 10,
  standard_hours numeric not null default 8,
  updated_at timestamptz not null default now()
);
insert into app_settings (id) values (true);

create trigger app_settings_updated_at before update on app_settings
  for each row execute function set_updated_at();

-- ----------------------------------------------------------------------------
-- profiles
-- ----------------------------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  employee_code text unique,
  full_name text not null,
  email text not null unique,
  role user_role not null default 'employee',
  status account_status not null default 'active',
  must_change_password boolean not null default false,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_role_status_idx on profiles (role, status);

create trigger profiles_updated_at before update on profiles
  for each row execute function set_updated_at();

-- ----------------------------------------------------------------------------
-- attendance
-- ----------------------------------------------------------------------------
create table attendance (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete restrict,
  work_date date not null,
  time_in timestamptz not null,
  time_out timestamptz,
  total_minutes int generated always as (
    case when time_out is null then null
    else floor(extract(epoch from (time_out - time_in)) / 60)::int
    end
  ) stored,
  status attendance_status not null default 'working',
  remarks text,
  is_corrected boolean not null default false,
  last_modified_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint chk_out_after_in check (time_out is null or time_out > time_in),
  constraint chk_shift_max_24h check (time_out is null or time_out - time_in < interval '24 hours'),
  constraint chk_status_consistent check (
    (status = 'working'    and time_out is null) or
    (status = 'incomplete' and time_out is null) or
    (status = 'completed'  and time_out is not null)
  )
);

-- One open (still-working) shift per employee at a time.
create unique index attendance_one_open_per_user
  on attendance (user_id) where status = 'working';

-- One attendance record per employee per calendar day (MVP: office-hours model,
-- no overlapping/night-shift ranges yet — see plan notes for the shift-phase
-- replacement using an EXCLUDE ... WITH tstzrange constraint).
create unique index attendance_one_per_day
  on attendance (user_id, work_date);

create index attendance_user_date_idx on attendance (user_id, work_date desc);
create index attendance_work_date_idx on attendance (work_date);
create index attendance_status_idx on attendance (status);

create trigger attendance_updated_at before update on attendance
  for each row execute function set_updated_at();

-- ----------------------------------------------------------------------------
-- attendance_logs (append-only audit trail)
-- ----------------------------------------------------------------------------
create table attendance_logs (
  id uuid primary key default gen_random_uuid(),
  attendance_id uuid references attendance(id) on delete set null,
  user_id uuid not null references profiles(id),
  action text not null check (action in ('clock_in','clock_out','create','correct','auto_incomplete')),
  old_value jsonb,
  new_value jsonb,
  changed_fields text[],
  reason text,
  performed_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create index attendance_logs_attendance_idx on attendance_logs (attendance_id);
create index attendance_logs_user_idx on attendance_logs (user_id);
create index attendance_logs_created_idx on attendance_logs (created_at desc);

create or replace function raise_immutable() returns trigger
language plpgsql as $$
begin
  raise exception 'attendance_logs is append-only';
end;
$$;

create trigger attendance_logs_immutable
  before update or delete on attendance_logs
  for each row execute function raise_immutable();

-- ============================================================================
-- HELPER FUNCTIONS (security definer — read profiles without RLS recursion)
-- ============================================================================
create or replace function current_role_name()
returns user_role language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

create or replace function is_active_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
  )
$$;

create or replace function is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles
    where id = auth.uid() and status = 'active'
  )
$$;

-- ============================================================================
-- auth.users -> profiles provisioning trigger
-- ============================================================================
create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, role, must_change_password)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    coalesce((new.raw_user_meta_data->>'role')::user_role, 'employee'),
    coalesce((new.raw_user_meta_data->>'must_change_password')::boolean, false)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ============================================================================
-- profiles column-level guard (RLS is row-level; this protects columns)
-- ============================================================================
create or replace function guard_profile_self_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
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

  if old.role = 'admin' and old.status = 'active'
     and (new.role <> 'admin' or new.status <> 'active')
     and (
       select count(*) from profiles
       where role = 'admin' and status = 'active' and id <> old.id
     ) = 0 then
    raise exception 'Cannot disable or demote the last active admin';
  end if;

  return new;
end;
$$;

create trigger profiles_guard_update
  before update on profiles
  for each row execute function guard_profile_self_update();

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
alter table profiles enable row level security;
alter table attendance enable row level security;
alter table attendance_logs enable row level security;
alter table app_settings enable row level security;

revoke all on profiles, attendance, attendance_logs, app_settings from anon;

-- profiles ---------------------------------------------------------------
create policy profiles_select on profiles for select to authenticated
  using ( id = auth.uid() or is_active_admin() );

create policy profiles_update_self on profiles for update to authenticated
  using ( id = auth.uid() )
  with check ( id = auth.uid() );

create policy profiles_update_admin on profiles for update to authenticated
  using ( is_active_admin() )
  with check ( is_active_admin() );

-- no insert / delete policies: rows are created only by handle_new_user()

-- attendance ---------------------------------------------------------------
create policy attendance_select_own on attendance for select to authenticated
  using ( user_id = auth.uid() and is_active_user() );

create policy attendance_select_admin on attendance for select to authenticated
  using ( is_active_admin() );

-- no insert / update / delete policies at all: writes only via RPCs below

-- attendance_logs ---------------------------------------------------------
create policy logs_select_admin on attendance_logs for select to authenticated
  using ( is_active_admin() );

revoke insert, update, delete on attendance_logs from authenticated, anon;

-- app_settings --------------------------------------------------------------
create policy app_settings_select on app_settings for select to authenticated
  using ( is_active_user() );

create policy app_settings_update_admin on app_settings for update to authenticated
  using ( is_active_admin() )
  with check ( is_active_admin() );

-- ============================================================================
-- WRITE RPCs — the only path to attendance data
-- ============================================================================

create or replace function clock_in(p_remarks text default null)
returns attendance
language plpgsql security definer set search_path = public as $$
declare
  v_now timestamptz := now();
  v_date date := (v_now at time zone 'Asia/Manila')::date;
  v_row attendance;
begin
  if not is_active_user() then
    raise exception 'ACCOUNT_INACTIVE';
  end if;

  begin
    insert into attendance (user_id, work_date, time_in, status, remarks)
    values (auth.uid(), v_date, v_now, 'working', nullif(trim(p_remarks), ''))
    returning * into v_row;
  exception
    when unique_violation then
      raise exception 'ALREADY_CLOCKED_IN';
  end;

  insert into attendance_logs (attendance_id, user_id, action, new_value, performed_by)
  values (v_row.id, auth.uid(), 'clock_in', to_jsonb(v_row), auth.uid());

  return v_row;
end;
$$;

create or replace function clock_out(p_remarks text default null)
returns attendance
language plpgsql security definer set search_path = public as $$
declare
  v_now timestamptz := now();
  v_old attendance;
  v_row attendance;
begin
  if not is_active_user() then
    raise exception 'ACCOUNT_INACTIVE';
  end if;

  select * into v_old from attendance
  where user_id = auth.uid() and status = 'working'
  for update;

  if not found then
    raise exception 'NOT_CLOCKED_IN';
  end if;

  update attendance
  set time_out = v_now,
      status = 'completed',
      remarks = coalesce(nullif(trim(p_remarks), ''), remarks)
  where id = v_old.id
  returning * into v_row;

  insert into attendance_logs (attendance_id, user_id, action, old_value, new_value, performed_by)
  values (v_row.id, auth.uid(), 'clock_out', to_jsonb(v_old), to_jsonb(v_row), auth.uid());

  return v_row;
end;
$$;

create or replace function admin_correct_attendance(
  p_attendance_id uuid,
  p_time_in timestamptz,
  p_time_out timestamptz,
  p_status attendance_status,
  p_reason text
)
returns attendance
language plpgsql security definer set search_path = public as $$
declare
  v_old attendance;
  v_row attendance;
  v_changed text[] := '{}';
begin
  if not is_active_admin() then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if p_reason is null or length(trim(p_reason)) < 10 then
    raise exception 'REASON_REQUIRED';
  end if;

  select * into v_old from attendance where id = p_attendance_id for update;
  if not found then
    raise exception 'ATTENDANCE_NOT_FOUND';
  end if;

  if p_time_in is distinct from v_old.time_in then v_changed := v_changed || 'time_in'; end if;
  if p_time_out is distinct from v_old.time_out then v_changed := v_changed || 'time_out'; end if;
  if p_status is distinct from v_old.status then v_changed := v_changed || 'status'; end if;

  update attendance
  set time_in = p_time_in,
      time_out = p_time_out,
      status = p_status,
      is_corrected = true,
      last_modified_by = auth.uid(),
      remarks = coalesce(remarks, '') ||
        case when coalesce(remarks, '') = '' then '' else E'\n' end ||
        'Corrected: ' || trim(p_reason)
  where id = p_attendance_id
  returning * into v_row;

  insert into attendance_logs
    (attendance_id, user_id, action, old_value, new_value, changed_fields, reason, performed_by)
  values
    (v_row.id, v_row.user_id, 'correct', to_jsonb(v_old), to_jsonb(v_row), v_changed, trim(p_reason), auth.uid());

  return v_row;
end;
$$;

-- Admin creates the day-one attendance row directly (rare: e.g. backfilling
-- a day an employee genuinely worked but never clocked in for). Reuses the
-- same reason + audit discipline as corrections.
create or replace function admin_create_attendance(
  p_user_id uuid,
  p_work_date date,
  p_time_in timestamptz,
  p_time_out timestamptz,
  p_reason text
)
returns attendance
language plpgsql security definer set search_path = public as $$
declare
  v_row attendance;
  v_status attendance_status := case when p_time_out is null then 'incomplete' else 'completed' end;
begin
  if not is_active_admin() then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if p_reason is null or length(trim(p_reason)) < 10 then
    raise exception 'REASON_REQUIRED';
  end if;

  insert into attendance (user_id, work_date, time_in, time_out, status, is_corrected, last_modified_by, remarks)
  values (p_user_id, p_work_date, p_time_in, p_time_out, v_status, true, auth.uid(), 'Created by admin: ' || trim(p_reason))
  returning * into v_row;

  insert into attendance_logs
    (attendance_id, user_id, action, new_value, reason, performed_by)
  values
    (v_row.id, v_row.user_id, 'create', to_jsonb(v_row), trim(p_reason), auth.uid());

  return v_row;
end;
$$;

-- ============================================================================
-- Nightly close-out job (requires pg_cron extension, enabled in Supabase
-- dashboard under Database > Extensions). Marks any shift left open from a
-- previous day as 'incomplete' — never invents a time_out.
-- ============================================================================
create or replace function auto_mark_incomplete()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_today date := (now() at time zone 'Asia/Manila')::date;
  r attendance;
begin
  for r in
    select * from attendance
    where status = 'working' and work_date < v_today
  loop
    update attendance set status = 'incomplete' where id = r.id;

    insert into attendance_logs (attendance_id, user_id, action, old_value, new_value, performed_by)
    values (r.id, r.user_id, 'auto_incomplete', to_jsonb(r),
            jsonb_set(to_jsonb(r), '{status}', '"incomplete"'), null);
  end loop;
end;
$$;

revoke all on function auto_mark_incomplete() from public, authenticated, anon;

-- RPC grants: anon gets nothing; each function enforces its own role check
-- internally (is_active_user / is_active_admin), so PUBLIC/authenticated
-- execute is safe — the security boundary is the check inside the body.
revoke all on function clock_in(text) from anon;
revoke all on function clock_out(text) from anon;
revoke all on function admin_correct_attendance(uuid, timestamptz, timestamptz, attendance_status, text) from anon;
revoke all on function admin_create_attendance(uuid, date, timestamptz, timestamptz, text) from anon;
grant execute on function clock_in(text) to authenticated;
grant execute on function clock_out(text) to authenticated;
grant execute on function admin_correct_attendance(uuid, timestamptz, timestamptz, attendance_status, text) to authenticated;
grant execute on function admin_create_attendance(uuid, date, timestamptz, timestamptz, text) to authenticated;

-- Uncomment after enabling the pg_cron extension in the Supabase dashboard:
-- select cron.schedule('auto-mark-incomplete', '10 16 * * *', 'select auto_mark_incomplete()');
-- (16:10 UTC = 00:10 Asia/Manila, next day)

-- ============================================================================
-- READ HELPERS
-- ============================================================================

-- Detailed attendance joined to the employee's name/email — the single
-- source both the admin roster and reports query against.
create or replace view v_attendance_detail as
select
  a.*,
  p.full_name,
  p.email,
  p.employee_code
from attendance a
join profiles p on p.id = a.user_id;

alter view v_attendance_detail set (security_invoker = true);

-- Daily roster: every active profile LEFT JOINed to that day's attendance.
-- Absence is synthesized (a null attendance row), never stored.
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
  order by p.full_name;
$$;

-- fn_daily_roster is security definer (bypasses RLS internally) so it must
-- never be callable directly by an ordinary authenticated role — only the
-- guarded wrapper below, which checks is_active_admin() first, is exposed.
revoke all on function fn_daily_roster(date) from public, authenticated, anon;

create or replace function fn_daily_roster_guarded(p_date date)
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
language plpgsql security definer set search_path = public as $$
begin
  if not is_active_admin() then
    raise exception 'NOT_AUTHORIZED';
  end if;
  return query select * from fn_daily_roster(p_date);
end;
$$;

revoke all on function fn_daily_roster_guarded(date) from public, anon;
grant execute on function fn_daily_roster_guarded(date) to authenticated;
