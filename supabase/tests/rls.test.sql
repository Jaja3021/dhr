-- ============================================================================
-- rls.test.sql — pgTAP suite proving RLS isolation and attendance invariants.
-- Run with: supabase test db
-- ============================================================================
begin;
select plan(18);

create extension if not exists pgtap schema extensions;

-- ---- fixtures: two employees + one admin, created via auth.users so the
--      handle_new_user trigger provisions matching profiles rows -------------
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data)
values
  ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-000000000000','authenticated','authenticated','emp-a@test.local', crypt('pw','pw'), now(), '{"full_name":"Employee A","role":"employee"}'),
  ('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-000000000000','authenticated','authenticated','emp-b@test.local', crypt('pw','pw'), now(), '{"full_name":"Employee B","role":"employee"}'),
  ('33333333-3333-3333-3333-333333333333','00000000-0000-0000-0000-000000000000','authenticated','authenticated','adm@test.local',   crypt('pw','pw'), now(), '{"full_name":"Admin One","role":"admin"}'),
  ('44444444-4444-4444-4444-444444444444','00000000-0000-0000-0000-000000000000','authenticated','authenticated','super@test.local', crypt('pw','pw'), now(), '{"full_name":"System Owner","role":"super_admin"}');

-- ---- as employee A: clock in ------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select isnt(clock_in('at desk'), null, 'employee A can clock in');

select throws_ok(
  $$ select clock_in() $$,
  'ALREADY_CLOCKED_IN',
  'a second clock_in for the same open shift is rejected'
);

select is(
  (select count(*)::int from attendance where user_id = '11111111-1111-1111-1111-111111111111'),
  1,
  'exactly one attendance row exists for employee A'
);

-- employee A cannot see employee B's (nonexistent yet) rows, and vice versa
select is(
  (select count(*)::int from attendance where user_id = '22222222-2222-2222-2222-222222222222'),
  0,
  'employee A cannot see employee B attendance rows'
);

-- employee A cannot read employee B's profile details beyond RLS boundary
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is(
  (select count(*)::int from profiles where id = '22222222-2222-2222-2222-222222222222'),
  0,
  'employee A cannot select employee B profile row'
);

-- employee A cannot escalate their own role
select throws_ok(
  $$ update profiles set role = 'admin' where id = '11111111-1111-1111-1111-111111111111' $$,
  'You cannot change your own role or status',
  'employee cannot self-promote to admin'
);

-- clock_out works for the owner
select isnt(clock_out('done'), null, 'employee A can clock out');

select throws_ok(
  $$ select clock_out() $$,
  'NOT_CLOCKED_IN',
  'clocking out twice fails cleanly'
);

-- ---- as employee B: RLS write boundary -------------------------------------
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select throws_ok(
  $$ insert into attendance (user_id, work_date, time_in) values ('22222222-2222-2222-2222-222222222222', current_date, now()) $$,
  null,
  'direct INSERT into attendance is blocked for employees (no insert policy)'
);

-- ---- as super admin: generates attendance + audit rows of its own ----------
-- These are the rows the regular admin must never see, asserted below.
set local request.jwt.claims = '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select isnt(clock_in('monitoring'), null, 'super admin can clock in');

select is(
  (select count(*)::int from profiles),
  4,
  'super admin can see every profile row, including its own hidden one'
);

-- ---- as admin: full visibility over staff, blind to the super admin --------
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select is(
  (select count(*)::int from attendance),
  1,
  'admin sees employee attendance but not the super admin''s row'
);

select is(
  (select count(*)::int from profiles),
  3,
  'admin sees all staff profiles but not the super admin'
);

select is(
  (select count(*)::int from profiles where id = '44444444-4444-4444-4444-444444444444'),
  0,
  'admin cannot select the super admin profile even by exact id'
);

select is(
  (select count(*)::int from attendance_logs
   where user_id = '44444444-4444-4444-4444-444444444444'),
  0,
  'super admin activity is absent from the audit log an admin can read'
);

select throws_ok(
  $$ update profiles set role = 'super_admin' where id = '33333333-3333-3333-3333-333333333333' $$,
  'Employee not found',
  'admin cannot promote themselves to super_admin'
);

-- Silently matches no rows (RLS USING excludes it) rather than erroring.
update profiles set full_name = 'Hacked' where id = '44444444-4444-4444-4444-444444444444';

set local request.jwt.claims = '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
select is(
  (select full_name from profiles where id = '44444444-4444-4444-4444-444444444444'),
  'System Owner',
  'admin cannot modify the super admin profile'
);

set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

-- admin correction requires a real reason
select throws_ok(
  $$ select admin_correct_attendance(
       (select id from attendance limit 1), now(), now(), 'completed', 'short'
     ) $$,
  'REASON_REQUIRED',
  'admin correction rejects a reason under 10 characters'
);

select * from finish();
rollback;
