-- ============================================================
-- 040_standard_role_grants.sql
--
-- Grants the API roles the table access hosted Supabase gives them
-- by default, so a locally rebuilt database behaves like production.
--
-- Hosted projects ship with default privileges granting the anon,
-- authenticated and service_role roles access to everything in public,
-- with RLS as the actual security boundary. The local stack applies
-- migrations to a bare Postgres where those defaults do not exist, so
-- every PostgREST query as an authenticated user failed with
-- "permission denied" — the whole app was unusable against a local
-- database, which is what this environment now exists for. Discovered
-- twice: first on schema_versions (039 gained an explicit grant), then
-- on meeting_rooms when the first seeded page render came back empty.
--
-- On production this whole file is a no-op restating existing grants.
-- Security is unchanged in both places: RLS remains the boundary, and
-- these roles had this access on hosted all along.
-- ============================================================

BEGIN;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

-- Cover tables created by later migrations too.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON ROUTINES TO anon, authenticated, service_role;

INSERT INTO schema_versions (version) VALUES ('040') ON CONFLICT DO NOTHING;

COMMIT;
