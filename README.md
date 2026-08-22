# Attendance Management System

Employee Time In / Time Out and Attendance Management System.
Next.js 16 (App Router) + Supabase (Postgres, Auth, RLS).

## What's implemented (Phases 1–3, plus parts of 4 & 5)

- **Phase 1 — Foundation**: Supabase schema, RLS, auth (login / forgot / reset / set password), route protection middleware, role-based app shell.
- **Phase 2 — Attendance**: `clock_in` / `clock_out` RPCs, server-time clock, employee dashboard, attendance history.
- **Phase 3 — Admin**: admin dashboard, today's roster, employee management (create with admin-set password, enable/disable), employee detail + history.
- **Phase 4 — Management**: attendance correction dialog (reason required), immutable audit log with readable diffs.
- **Phase 5 — Reporting**: filterable report view + CSV export. PDF export is not yet built (see below).

## Prerequisites

- Node.js 20+
- A Supabase project (free tier is fine) — https://supabase.com/dashboard
- Docker Desktop, only if you want to run Supabase locally via the CLI

## 1. Set up Supabase

### Option A — hosted project (fastest)

1. Create a project at supabase.com.
2. In the SQL Editor, run `supabase/migrations/0001_init.sql` in full.
3. **Do not** run `supabase/seed.sql` against a hosted project as-is — it inserts directly into `auth.users`, which only local/dev Postgres allows cleanly. On a hosted project, create the first admin instead via:
   - Dashboard → Authentication → Users → Add User (set email + password), then
   - SQL Editor: `update profiles set role = 'admin' where email = 'you@company.com';`
4. In Authentication → Providers → Email, turn **off** "Allow new users to sign up" — accounts are created only by an admin, from Employees → Add Employee. That form has the admin set a temporary password directly (no email delivery required); the new account is required to set its own password on first login.
5. Copy your Project URL, anon key, and service_role key into `.env.local` (see below).
6. (Optional but recommended) Enable the `pg_cron` extension (Database → Extensions), then run the commented-out `cron.schedule(...)` line at the bottom of the migration to enable the nightly incomplete-shift job.

### Option B — local dev via CLI

```bash
npx supabase start        # requires Docker running
npx supabase db reset     # applies migrations/0001_init.sql + seed.sql
```
This seeds one admin: `admin@example.com` / `Admin123!`.
The CLI prints your local URL/keys — put them in `.env.local`.

## 2. Configure environment

```bash
cp .env.local.example .env.local
```
Fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`.

## 3. Run

```bash
npm install
npm run dev
```
Visit http://localhost:3000 — you'll land on `/login`.

## 4. Test the RLS/attendance invariants

```bash
npx supabase test db
```
Runs `supabase/tests/rls.test.sql` (pgTAP): proves employee-to-employee isolation, duplicate clock-in/out rejection, self-promotion blocking, and correction reason enforcement. Requires local Supabase (`supabase start`).

## Project structure

```
app/            routes: (auth) public pages, (app) authed shell + admin/*
features/       feature-owned actions/queries/schemas/components
                (attendance, employees, audit, reports, auth)
components/     shared UI (shadcn primitives) + layout (sidebar/topbar/shell)
lib/            supabase clients, auth guards, datetime, error mapping
supabase/       migrations (schema+RLS+RPCs), seed, pgTAP tests, CLI config
types/          hand-authored Database types mirroring the SQL schema
```

## Not yet built (see the original plan for the full breakdown)

- PDF export (`@react-pdf/renderer` route) — CSV export is functional today.
- Late/overtime detection, break tracking, shift scheduling — `app_settings` and the schema are shaped to add these without a rewrite.
- Realtime subscription on the admin "Currently Working" list (currently refresh-on-navigation via `revalidatePath`).
- Rate limiting on `/login` and clock actions.
- Regenerated Supabase types (`types/database.ts` is hand-authored to match the migration; once linked, replace it with `npx supabase gen types typescript --linked`).

## A note on the type system

`types/database.ts` uses `type` aliases, not `interface`s, for every row shape. This isn't a style choice — Supabase's query builder validates the `Database` generic with a conditional type that checks each table/view against `Record<string, unknown>`, and plain `interface`s fail that check silently (every query resolves to `never` with no build error, only confusing downstream type errors). If you regenerate this file, keep that in mind if you ever hand-edit it.
