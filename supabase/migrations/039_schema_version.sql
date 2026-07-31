-- ============================================================
-- 039_schema_version.sql
--
-- Lets the app refuse to serve against a database that is behind it.
--
-- WHY THIS EXISTS
--   Code and schema reach production through different channels: Railway
--   redeploys on every push to main, migrations do not. Twice now a
--   deploy has gone out ahead of its migration — 037 reached production
--   by hand after the fact, and 038 was one check away from an outage
--   because createSession and endSession read columns the database did
--   not yet have.
--
--   supabase_migrations.schema_migrations cannot be used for this. It
--   only records what `supabase db push` applied; migrations applied
--   with `db query -f` or psql leave no trace, which is exactly how this
--   project has been applying them. Staging's tracking table stopped at
--   031 while 032-037 were genuinely present.
--
-- THE CONVENTION THIS ESTABLISHES
--   Every migration from here on ends with:
--
--     INSERT INTO schema_versions (version) VALUES ('NNN')
--       ON CONFLICT DO NOTHING;
--
--   The row is written by the migration itself, so it is recorded however
--   the migration was applied — push, psql, or the SQL editor. The app
--   compares the newest row against the version it was built expecting
--   and fails its health check if the database is behind, which stops
--   Railway promoting a deploy whose migration has not run.
-- ============================================================

BEGIN;

CREATE TABLE IF NOT EXISTS schema_versions (
  version    TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE schema_versions IS
  'One row per applied migration, written by the migration itself. Read by /api/health to refuse a deploy that is ahead of the database.';

-- Nothing writes here except migrations, so reads are all that need granting.
ALTER TABLE schema_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone authenticated can read schema versions" ON schema_versions;
CREATE POLICY "Anyone authenticated can read schema versions"
  ON schema_versions FOR SELECT
  TO authenticated
  USING (true);

-- Granted explicitly rather than relying on the default privileges Supabase
-- configures on hosted projects. The local stack does not reproduce them, so
-- without this the health check passes in production and fails locally — the
-- worst shape for a guard, since it would be discovered only on a machine
-- where it does not matter. RLS above still governs what authenticated sees.
GRANT SELECT ON public.schema_versions TO authenticated, service_role;

-- Backfill everything already applied. Derived from the migration files
-- present at the time this was written; a database missing any of these
-- was already broken in ways this table cannot describe.
INSERT INTO schema_versions (version)
SELECT v FROM (VALUES
  ('001'),('002'),('003'),('004'),('005'),('006'),('007'),('008'),('009'),('010'),
  ('011'),('012'),('013'),('014'),('015'),('016'),('017'),('018'),('019'),('020'),
  ('021'),('022'),('023'),('024'),('025'),('026'),('027'),('028'),('029'),
  ('031'),('032'),('033'),('034'),('035'),('036'),('037'),('038'),('039')
) AS x(v)
ON CONFLICT DO NOTHING;

COMMIT;
