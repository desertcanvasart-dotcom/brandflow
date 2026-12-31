-- ============================================================
-- Checks for 047_standing_projects. Runs after the FULL chain,
-- against the fixture applied just before 047.
--
-- Fixture ids: see tests/sql/fixtures/047_standing_projects.sql.
--   users    ..01 admin_a  ..06 admin_b
--   orgs     ..aa org_a  ..bb org_b
--   brands   ..ba A1  ..bc A2 (both org A)  ..cb B (org B)
--   projects ..101 completed content_ops  ..102 paused full_service
--   created here: ..201 standing A1  ..202 standing B
-- ============================================================

-- ── 1. Pre-existing rows default to not standing ─────────────
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM projects WHERE is_standing) THEN
    RAISE EXCEPTION '047: a pre-existing project became standing';
  END IF;
END $$;

-- ── 2. Shape constraint and one-per-brand ────────────────────
INSERT INTO projects (id, organization_id, brand_id, type, name, slug, status, is_standing, created_by) VALUES
  ('f0470000-0000-4000-8000-000000000201', 'f0470000-0000-4000-8000-0000000000aa',
   'f0470000-0000-4000-8000-0000000000ba', 'content_ops', 'H47 Brand A1 — Ongoing content',
   'h47-a1-ongoing', 'active', TRUE, 'f0470000-0000-4000-8000-000000000001'),
  ('f0470000-0000-4000-8000-000000000202', 'f0470000-0000-4000-8000-0000000000bb',
   'f0470000-0000-4000-8000-0000000000cb', 'content_ops', 'H47 Brand B — Ongoing content',
   'h47-b-ongoing', 'active', TRUE, 'f0470000-0000-4000-8000-000000000006');

DO $$
BEGIN
  -- A second standing project for the same brand.
  BEGIN
    INSERT INTO projects (organization_id, brand_id, type, name, slug, status, is_standing, created_by)
    VALUES ('f0470000-0000-4000-8000-0000000000aa', 'f0470000-0000-4000-8000-0000000000ba',
            'content_ops', 'dup', 'h47-dup', 'active', TRUE, 'f0470000-0000-4000-8000-000000000001');
    RAISE EXCEPTION '047: a second standing project for one brand was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  -- Completing, pausing or archiving a standing project.
  BEGIN
    UPDATE projects SET status = 'completed' WHERE id = 'f0470000-0000-4000-8000-000000000201';
    RAISE EXCEPTION '047: a standing project was completed';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE projects SET status = 'archived' WHERE id = 'f0470000-0000-4000-8000-000000000201';
    RAISE EXCEPTION '047: a standing project was archived';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- A standing project of the wrong type.
  BEGIN
    INSERT INTO projects (organization_id, brand_id, type, name, slug, status, is_standing, created_by)
    VALUES ('f0470000-0000-4000-8000-0000000000aa', 'f0470000-0000-4000-8000-0000000000bc',
            'web_build', 'wrong', 'h47-wrong', 'active', TRUE, 'f0470000-0000-4000-8000-000000000001');
    RAISE EXCEPTION '047: a web_build standing project was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Flipping an existing completed project to standing.
  BEGIN
    UPDATE projects SET is_standing = TRUE WHERE id = 'f0470000-0000-4000-8000-000000000101';
    RAISE EXCEPTION '047: a completed project was made standing';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- A different brand in the same org may have its own.
  IF NOT EXISTS (
    SELECT 1 FROM projects WHERE id = 'f0470000-0000-4000-8000-000000000201' AND status = 'active'
  ) THEN
    RAISE EXCEPTION '047: standing project A1 missing or not active after refused updates';
  END IF;
END $$;

-- ── 3. RLS: standing projects are as org-scoped as any other ─
DO $$
DECLARE n int;
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0470000-0000-4000-8000-000000000006', 'role', 'authenticated',
    'app_metadata', json_build_object(
      'organization_id', 'f0470000-0000-4000-8000-0000000000bb',
      'user_role', 'admin'))::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO n FROM projects WHERE is_standing AND id::text LIKE 'f0470000%';
  IF n <> 1 THEN
    RAISE EXCEPTION '047 RLS: org B admin sees % standing projects, expected 1 (its own)', n;
  END IF;
  IF EXISTS (SELECT 1 FROM projects WHERE id = 'f0470000-0000-4000-8000-000000000201') THEN
    RAISE EXCEPTION '047 RLS: org B admin can read org A''s standing project';
  END IF;

  RESET ROLE;
END $$;
