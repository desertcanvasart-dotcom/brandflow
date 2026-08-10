-- ============================================================
-- Checks for 002_rls_policies — the core tenant boundary.
--
-- Everything else in the schema chains off these policies (phases,
-- tasks, content, deliverables all resolve through projects), so
-- this file asserts the primitives: org-scoped reads, the role
-- ladder on writes, and portal-client brand scoping.
--
-- Fixture is created here, committed, prefix f0020000 — checks
-- files run after the full chain, so all tables exist. Counts are
-- always scoped to the prefix: other fixtures' rows share the DB.
--
--   users   ..01 admin_a  ..02 manager_a  ..03 creator_a
--           ..04 viewer_a ..05 admin_b    ..06 client
--   orgs    ..aa org_a  ..bb org_b  ..cc client's own org
--   brands  ..b1 A1  ..b2 A2  ..b3 B1     (client granted A1 only)
--   projects ..11 PA1(A1)  ..12 PA2(A2)  ..13 PB1(B1)
--   tasks   ..21 TA1(PA1, assignee creator_a)  ..22 TA2(PA2)  ..23 TB1
-- ============================================================

INSERT INTO auth.users (id, aud, role, email) VALUES
  ('f0020000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'h02-admin-a@test.local'),
  ('f0020000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'h02-manager-a@test.local'),
  ('f0020000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'h02-creator-a@test.local'),
  ('f0020000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'h02-viewer-a@test.local'),
  ('f0020000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'h02-admin-b@test.local'),
  ('f0020000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'h02-client@test.local')
ON CONFLICT (id) DO NOTHING;

INSERT INTO organizations (id, name, slug) VALUES
  ('f0020000-0000-4000-8000-0000000000aa', 'H02 Org A', 'h02-org-a'),
  ('f0020000-0000-4000-8000-0000000000bb', 'H02 Org B', 'h02-org-b'),
  ('f0020000-0000-4000-8000-0000000000cc', 'H02 Client Org', 'h02-client-org')
ON CONFLICT (id) DO NOTHING;

INSERT INTO organization_members (organization_id, user_id, role, display_name) VALUES
  ('f0020000-0000-4000-8000-0000000000aa', 'f0020000-0000-4000-8000-000000000001', 'admin',   'H02 Admin A'),
  ('f0020000-0000-4000-8000-0000000000aa', 'f0020000-0000-4000-8000-000000000002', 'manager', 'H02 Manager A'),
  ('f0020000-0000-4000-8000-0000000000aa', 'f0020000-0000-4000-8000-000000000003', 'creator', 'H02 Creator A'),
  ('f0020000-0000-4000-8000-0000000000aa', 'f0020000-0000-4000-8000-000000000004', 'viewer',  'H02 Viewer A'),
  ('f0020000-0000-4000-8000-0000000000bb', 'f0020000-0000-4000-8000-000000000005', 'admin',   'H02 Admin B'),
  -- Portal clients live in their OWN org (see 033's header) — brand
  -- access comes from client_access, never from org membership.
  ('f0020000-0000-4000-8000-0000000000cc', 'f0020000-0000-4000-8000-000000000006', 'client',  'H02 Client')
ON CONFLICT (organization_id, user_id) DO NOTHING;

INSERT INTO brands (id, organization_id, name, slug) VALUES
  ('f0020000-0000-4000-8000-0000000000b1', 'f0020000-0000-4000-8000-0000000000aa', 'H02 A1', 'h02-a1'),
  ('f0020000-0000-4000-8000-0000000000b2', 'f0020000-0000-4000-8000-0000000000aa', 'H02 A2', 'h02-a2'),
  ('f0020000-0000-4000-8000-0000000000b3', 'f0020000-0000-4000-8000-0000000000bb', 'H02 B1', 'h02-b1')
ON CONFLICT (id) DO NOTHING;

INSERT INTO client_access (brand_id, user_id) VALUES
  ('f0020000-0000-4000-8000-0000000000b1', 'f0020000-0000-4000-8000-000000000006')
ON CONFLICT (brand_id, user_id) DO NOTHING;

INSERT INTO projects (id, organization_id, brand_id, type, name, slug, created_by) VALUES
  ('f0020000-0000-4000-8000-000000000011', 'f0020000-0000-4000-8000-0000000000aa',
   'f0020000-0000-4000-8000-0000000000b1', 'content_ops', 'H02 PA1', 'h02-pa1',
   'f0020000-0000-4000-8000-000000000001'),
  ('f0020000-0000-4000-8000-000000000012', 'f0020000-0000-4000-8000-0000000000aa',
   'f0020000-0000-4000-8000-0000000000b2', 'content_ops', 'H02 PA2', 'h02-pa2',
   'f0020000-0000-4000-8000-000000000001'),
  ('f0020000-0000-4000-8000-000000000013', 'f0020000-0000-4000-8000-0000000000bb',
   'f0020000-0000-4000-8000-0000000000b3', 'content_ops', 'H02 PB1', 'h02-pb1',
   'f0020000-0000-4000-8000-000000000005')
ON CONFLICT (id) DO NOTHING;

INSERT INTO tasks (id, project_id, title, assignee_id, created_by) VALUES
  ('f0020000-0000-4000-8000-000000000021', 'f0020000-0000-4000-8000-000000000011',
   'H02 TA1', 'f0020000-0000-4000-8000-000000000003', 'f0020000-0000-4000-8000-000000000001'),
  ('f0020000-0000-4000-8000-000000000022', 'f0020000-0000-4000-8000-000000000012',
   'H02 TA2', NULL, 'f0020000-0000-4000-8000-000000000001'),
  ('f0020000-0000-4000-8000-000000000023', 'f0020000-0000-4000-8000-000000000013',
   'H02 TB1', NULL, 'f0020000-0000-4000-8000-000000000005')
ON CONFLICT (id) DO NOTHING;

-- ── 1. Org-scoped reads, both directions ─────────────────────
DO $$
DECLARE n int;
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0020000-0000-4000-8000-000000000001', 'role', 'authenticated',
    'app_metadata', json_build_object(
      'organization_id', 'f0020000-0000-4000-8000-0000000000aa',
      'user_role', 'admin'))::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO n FROM brands   WHERE id::text LIKE 'f0020000%';
  IF n <> 2 THEN RAISE EXCEPTION '002: org A admin sees % brands, expected 2', n; END IF;
  SELECT count(*) INTO n FROM projects WHERE id::text LIKE 'f0020000%';
  IF n <> 2 THEN RAISE EXCEPTION '002: org A admin sees % projects, expected 2', n; END IF;
  SELECT count(*) INTO n FROM tasks    WHERE id::text LIKE 'f0020000%';
  IF n <> 2 THEN RAISE EXCEPTION '002: org A admin sees % tasks, expected 2', n; END IF;

  IF EXISTS (SELECT 1 FROM projects WHERE id = 'f0020000-0000-4000-8000-000000000013') THEN
    RAISE EXCEPTION '002: org A admin can read an org B project';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0020000-0000-4000-8000-000000000005', 'role', 'authenticated',
    'app_metadata', json_build_object(
      'organization_id', 'f0020000-0000-4000-8000-0000000000bb',
      'user_role', 'admin'))::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO n FROM projects WHERE id::text LIKE 'f0020000%';
  IF n <> 1 THEN RAISE EXCEPTION '002: org B admin sees % projects, expected 1', n; END IF;
  SELECT count(*) INTO n FROM brands   WHERE id::text LIKE 'f0020000%';
  IF n <> 1 THEN RAISE EXCEPTION '002: org B admin sees % brands, expected 1', n; END IF;
END $$;

-- ── 2. Role ladder: viewer reads, writes nothing ─────────────
DO $$
DECLARE n int;
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0020000-0000-4000-8000-000000000004', 'role', 'authenticated',
    'app_metadata', json_build_object(
      'organization_id', 'f0020000-0000-4000-8000-0000000000aa',
      'user_role', 'viewer'))::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO n FROM projects WHERE id::text LIKE 'f0020000%';
  IF n <> 2 THEN RAISE EXCEPTION '002: viewer sees % projects, expected 2', n; END IF;

  BEGIN
    INSERT INTO projects (organization_id, brand_id, type, name, slug, created_by)
    VALUES ('f0020000-0000-4000-8000-0000000000aa', 'f0020000-0000-4000-8000-0000000000b1',
            'content_ops', 'viewer project', 'h02-viewer-p', 'f0020000-0000-4000-8000-000000000004');
    RAISE EXCEPTION '002: viewer INSERT project was ALLOWED';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO tasks (project_id, title, created_by)
    VALUES ('f0020000-0000-4000-8000-000000000011', 'viewer task',
            'f0020000-0000-4000-8000-000000000004');
    RAISE EXCEPTION '002: viewer INSERT task was ALLOWED';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- Not the assignee, not manager+: update filters to zero rows.
  UPDATE tasks SET title = 'x' WHERE id = 'f0020000-0000-4000-8000-000000000022';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION '002: viewer UPDATE task touched % rows', n; END IF;
END $$;

-- ── 3. Role ladder: creator writes tasks, not projects ───────
BEGIN;
DO $$
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0020000-0000-4000-8000-000000000003', 'role', 'authenticated',
    'app_metadata', json_build_object(
      'organization_id', 'f0020000-0000-4000-8000-0000000000aa',
      'user_role', 'creator'))::text, true);
END $$;
SET LOCAL ROLE authenticated;

-- Allowed: creating a task in the own org (rolled back below).
INSERT INTO tasks (project_id, title, created_by)
VALUES ('f0020000-0000-4000-8000-000000000011', 'h02 creator task',
        'f0020000-0000-4000-8000-000000000003');

DO $$
DECLARE n int;
BEGIN
  BEGIN
    INSERT INTO projects (organization_id, brand_id, type, name, slug, created_by)
    VALUES ('f0020000-0000-4000-8000-0000000000aa', 'f0020000-0000-4000-8000-0000000000b1',
            'content_ops', 'creator project', 'h02-creator-p', 'f0020000-0000-4000-8000-000000000003');
    RAISE EXCEPTION '002: creator INSERT project was ALLOWED';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- Own assignment: may update. Someone else's: filtered out.
  UPDATE tasks SET title = 'H02 TA1' WHERE id = 'f0020000-0000-4000-8000-000000000021';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN RAISE EXCEPTION '002: assignee UPDATE own task touched % rows, expected 1', n; END IF;

  UPDATE tasks SET title = 'x' WHERE id = 'f0020000-0000-4000-8000-000000000022';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION '002: creator UPDATE of unassigned task touched % rows', n; END IF;

  DELETE FROM tasks WHERE id = 'f0020000-0000-4000-8000-000000000021';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION '002: creator DELETE task removed % rows', n; END IF;
END $$;
ROLLBACK;

-- ── 4. Role ladder: manager creates projects, only admin deletes ─
BEGIN;
DO $$
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0020000-0000-4000-8000-000000000002', 'role', 'authenticated',
    'app_metadata', json_build_object(
      'organization_id', 'f0020000-0000-4000-8000-0000000000aa',
      'user_role', 'manager'))::text, true);
END $$;
SET LOCAL ROLE authenticated;

INSERT INTO projects (organization_id, brand_id, type, name, slug, created_by)
VALUES ('f0020000-0000-4000-8000-0000000000aa', 'f0020000-0000-4000-8000-0000000000b1',
        'content_ops', 'H02 manager project', 'h02-manager-p',
        'f0020000-0000-4000-8000-000000000002');

DO $$
DECLARE n int;
BEGIN
  DELETE FROM projects WHERE id = 'f0020000-0000-4000-8000-000000000012';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION '002: manager DELETE project removed % rows (admin-only)', n; END IF;
END $$;
ROLLBACK;

-- ── 5. Portal client: brand-granted rows only ────────────────
DO $$
DECLARE n int;
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0020000-0000-4000-8000-000000000006', 'role', 'authenticated',
    'app_metadata', json_build_object(
      'organization_id', 'f0020000-0000-4000-8000-0000000000cc',
      'user_role', 'client'))::text, true);
  SET LOCAL ROLE authenticated;

  -- Granted brand A1 only: sees that brand, its project, its task —
  -- and nothing from brand A2, despite both living in org A.
  SELECT count(*) INTO n FROM brands WHERE id::text LIKE 'f0020000%';
  IF n <> 1 THEN RAISE EXCEPTION '002: client sees % brands, expected 1', n; END IF;

  SELECT count(*) INTO n FROM projects WHERE id::text LIKE 'f0020000%';
  IF n <> 1 THEN RAISE EXCEPTION '002: client sees % projects, expected 1', n; END IF;
  IF EXISTS (SELECT 1 FROM projects WHERE id = 'f0020000-0000-4000-8000-000000000012') THEN
    RAISE EXCEPTION '002: client can read a project of an ungranted brand';
  END IF;

  SELECT count(*) INTO n FROM tasks WHERE id::text LIKE 'f0020000%';
  IF n <> 1 THEN RAISE EXCEPTION '002: client sees % tasks, expected 1', n; END IF;

  BEGIN
    INSERT INTO projects (organization_id, brand_id, type, name, slug, created_by)
    VALUES ('f0020000-0000-4000-8000-0000000000aa', 'f0020000-0000-4000-8000-0000000000b1',
            'content_ops', 'client project', 'h02-client-p', 'f0020000-0000-4000-8000-000000000006');
    RAISE EXCEPTION '002: client INSERT project was ALLOWED';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
