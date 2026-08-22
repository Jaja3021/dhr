-- ============================================================================
-- 0002_super_admin_enum.sql
-- Adds the 'super_admin' role value.
--
-- This is deliberately alone in its own migration file. Postgres refuses to
-- let a newly added enum value be referenced by other statements in the same
-- transaction that added it ("unsafe use of new value of enum type"), and
-- every policy in 0003 references 'super_admin' literally. Splitting the
-- ALTER TYPE into its own migration lets it commit first.
-- ============================================================================

alter type user_role add value if not exists 'super_admin';
