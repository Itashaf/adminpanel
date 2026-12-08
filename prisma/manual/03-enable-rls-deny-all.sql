-- Deny-all Row Level Security for every table in the public schema.
-- Run once in the Supabase SQL Editor (Mumbai project).
--
-- RLS on with no policy means the Supabase Data API (anon / authenticated keys) can read and write
-- nothing. The Prisma connection role has BYPASSRLS, so the app keeps working unchanged.
-- This is not per-school isolation; that stays in the app (schoolId in every query).

-- Step 0: check the role the app connects with. Must show rolbypassrls = true.
-- If it shows false, STOP and do not run step 1, or the app will see empty tables.
SELECT rolname, rolbypassrls FROM pg_roles WHERE rolname = current_user;

-- Step 1: enable RLS on every table in public (covers tables added later by prisma db push too,
-- if you run this again).
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
  END LOOP;
END $$;

-- Step 2: verify. Every row should show rls_enabled = true.
SELECT tablename, rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY rowsecurity, tablename;

-- Rollback, only if something breaks:
-- DO $$ DECLARE r record; BEGIN
--   FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
--     EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', r.tablename);
--   END LOOP;
-- END $$;
