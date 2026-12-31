-- ============================================================
-- 047_standing_projects.sql
--
-- A permanent home for a brand's recurring content.
--
-- WHY
--   Content items hang off tasks, and tasks hang off projects. Client
--   work fits that chain naturally: a project starts, runs, finishes.
--   A brand's ongoing social content does not: it never finishes, and
--   making someone invent a new "November content" project every month
--   just to have somewhere to put posts is the wrong shape. A standing
--   project is the one project per brand that is always there for that.
--
-- WHAT A STANDING PROJECT IS
--   * type = 'content_ops' and status = 'active', always. Enforced
--     here by a CHECK rather than only in the app, so the row cannot
--     be completed, paused or archived by any path (a stray update, a
--     direct PostgREST call, a future bulk-archive feature). It is
--     created by project.ensureStanding and never by hand.
--   * at most one per brand, enforced by a partial unique index. That
--     index is also what makes ensureStanding race-safe: two callers
--     creating at once get one row and one 23505, and the loser re-reads.
--
-- WHAT THIS DOES NOT CHANGE
--   RLS. A standing project is an ordinary row of projects and is read
--   and written under the existing 002 policies, so it is exactly as
--   org-scoped as any other project. Hiding it from the Timeline and
--   the Projects list is a display choice made in the app, not access.
--
-- Existing rows all take the default FALSE, so nothing becomes
-- standing on the day this ships.
-- ============================================================

BEGIN;

ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS is_standing BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN projects.is_standing IS
  'The brand''s permanent content_ops project for recurring content. One per brand, always active. Created by project.ensureStanding.';

ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_standing_shape;
ALTER TABLE projects
  ADD CONSTRAINT projects_standing_shape
  CHECK (NOT is_standing OR (type = 'content_ops' AND status = 'active'));

CREATE UNIQUE INDEX IF NOT EXISTS projects_one_standing_per_brand
  ON projects (brand_id)
  WHERE is_standing;

INSERT INTO schema_versions (version) VALUES ('047') ON CONFLICT DO NOTHING;

COMMIT;
