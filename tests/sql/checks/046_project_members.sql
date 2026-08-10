-- ============================================================
-- Checks for 046_project_members. Runs after the FULL migration
-- chain, against the fixture applied just before 046.
--
-- Assertions RAISE EXCEPTION on failure (aborts via ON_ERROR_STOP).
-- Statements that MUST be refused run in nested BEGIN/EXCEPTION
-- blocks trapping the exact SQLSTATE, so an expected refusal
-- passes and an unexpected acceptance fails loudly.
--
-- Fixture ids: see tests/sql/fixtures/046_project_members.sql.
--   users   ..01 admin_a  ..02 manager_a  ..03 creator_a
--           ..04 inactive_a  ..05 ghost  ..06 admin_b
--   orgs    ..aa org_a  ..bb org_b
--   projects ..101 P1  ..102 P2  ..103 P3(org B)
-- ============================================================

-- ── 1. Backfill produced exactly the designed roster ─────────
DO $$
DECLARE bad int;
BEGIN
  -- Exact expected set, row for row. A LEFT-JOIN diff in both
  -- directions: anything missing or extra is a failure.
  WITH expected(project_id, user_id, project_role) AS (VALUES
    ('f0460000-0000-4000-8000-000000000101'::uuid, 'f0460000-0000-4000-8000-000000000001'::uuid, 'lead'),
    ('f0460000-0000-4000-8000-000000000101'::uuid, 'f0460000-0000-4000-8000-000000000003'::uuid, 'member'),
    ('f0460000-0000-4000-8000-000000000102'::uuid, 'f0460000-0000-4000-8000-000000000002'::uuid, 'lead'),
    ('f0460000-0000-4000-8000-000000000102'::uuid, 'f0460000-0000-4000-8000-000000000003'::uuid, 'member'),
    ('f0460000-0000-4000-8000-000000000103'::uuid, 'f0460000-0000-4000-8000-000000000006'::uuid, 'lead')
  ),
  actual AS (
    SELECT project_id, user_id, project_role FROM project_members
    WHERE project_id::text LIKE 'f0460000%'
  ),
  diff AS (
    SELECT * FROM expected EXCEPT SELECT * FROM actual
    UNION ALL
    SELECT * FROM actual EXCEPT SELECT * FROM expected
  )
  SELECT count(*) INTO bad FROM diff;
  IF bad <> 0 THEN
    RAISE EXCEPTION '046 backfill: roster differs from expected set by % row(s)', bad;
  END IF;

  -- The two exclusion cases, named, so a regression reads clearly.
  IF EXISTS (SELECT 1 FROM project_members WHERE user_id = 'f0460000-0000-4000-8000-000000000004') THEN
    RAISE EXCEPTION '046 backfill: deactivated member was seeded onto a roster';
  END IF;
  IF EXISTS (SELECT 1 FROM project_members WHERE user_id = 'f0460000-0000-4000-8000-000000000005') THEN
    RAISE EXCEPTION '046 backfill: assignee with no org membership was seeded';
  END IF;

  -- Promotion: manager_a was seeded as member by pass 1 (task
  -- assignee), then must have been raised to lead by pass 2.
  -- Covered by the exact-set diff above; this names the intent.
  IF (SELECT project_role FROM project_members
      WHERE project_id = 'f0460000-0000-4000-8000-000000000102'
        AND user_id   = 'f0460000-0000-4000-8000-000000000002') <> 'lead' THEN
    RAISE EXCEPTION '046 backfill: creator-with-task was not promoted to lead';
  END IF;

  IF EXISTS (SELECT 1 FROM project_members
             WHERE project_id::text LIKE 'f0460000%' AND added_by IS NULL) THEN
    RAISE EXCEPTION '046 backfill: added_by left NULL';
  END IF;
END $$;

-- ── 2. RLS: reads are org-scoped ─────────────────────────────
DO $$
DECLARE n int;
BEGIN
  -- admin_a (org A) sees org A's 4 roster rows and none of org B's.
  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0460000-0000-4000-8000-000000000001', 'role', 'authenticated',
    'app_metadata', json_build_object(
      'organization_id', 'f0460000-0000-4000-8000-0000000000aa',
      'user_role', 'admin'))::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO n FROM project_members WHERE project_id::text LIKE 'f0460000%';
  IF n <> 4 THEN RAISE EXCEPTION '046 RLS: org A admin sees % roster rows, expected 4', n; END IF;

  SELECT count(*) INTO n FROM project_members
    WHERE project_id = 'f0460000-0000-4000-8000-000000000103';
  IF n <> 0 THEN RAISE EXCEPTION '046 RLS: org A admin can read org B roster (% rows)', n; END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  -- admin_b (org B): the mirror image.
  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0460000-0000-4000-8000-000000000006', 'role', 'authenticated',
    'app_metadata', json_build_object(
      'organization_id', 'f0460000-0000-4000-8000-0000000000bb',
      'user_role', 'admin'))::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO n FROM project_members WHERE project_id::text LIKE 'f0460000%';
  IF n <> 1 THEN RAISE EXCEPTION '046 RLS: org B admin sees % roster rows, expected 1', n; END IF;
END $$;

-- ── 3. RLS: creators read but cannot write ───────────────────
DO $$
DECLARE n int;
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0460000-0000-4000-8000-000000000003', 'role', 'authenticated',
    'app_metadata', json_build_object(
      'organization_id', 'f0460000-0000-4000-8000-0000000000aa',
      'user_role', 'creator'))::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO n FROM project_members WHERE project_id::text LIKE 'f0460000%';
  IF n <> 4 THEN RAISE EXCEPTION '046 RLS: creator sees % roster rows, expected 4', n; END IF;

  BEGIN
    INSERT INTO project_members (project_id, user_id)
    VALUES ('f0460000-0000-4000-8000-000000000101', 'f0460000-0000-4000-8000-000000000002');
    RAISE EXCEPTION '046 RLS: creator INSERT into project_members was ALLOWED';
  EXCEPTION WHEN insufficient_privilege THEN NULL;  -- 42501, expected
  END;

  DELETE FROM project_members WHERE project_id = 'f0460000-0000-4000-8000-000000000101';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION '046 RLS: creator DELETE removed % rows', n; END IF;
END $$;

-- ── 4. RLS: managers write in their org, nowhere else ────────
BEGIN;
-- set_config(..., true) is transaction-local, so setting it inside a
-- DO block still binds the claims to this explicit transaction.
DO $$
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0460000-0000-4000-8000-000000000002', 'role', 'authenticated',
    'app_metadata', json_build_object(
      'organization_id', 'f0460000-0000-4000-8000-0000000000aa',
      'user_role', 'manager'))::text, true);
END $$;
SET LOCAL ROLE authenticated;

-- Own org: must succeed (ON_ERROR_STOP fails the run if refused).
INSERT INTO project_members (project_id, user_id, project_role, added_by)
VALUES ('f0460000-0000-4000-8000-000000000101',
        'f0460000-0000-4000-8000-000000000002', 'member',
        'f0460000-0000-4000-8000-000000000002');

DO $$
DECLARE n int;
BEGIN
  -- Cross-org write: must be refused.
  BEGIN
    INSERT INTO project_members (project_id, user_id)
    VALUES ('f0460000-0000-4000-8000-000000000103', 'f0460000-0000-4000-8000-000000000002');
    RAISE EXCEPTION '046 RLS: manager INSERT into another org was ALLOWED';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  DELETE FROM project_members WHERE project_id = 'f0460000-0000-4000-8000-000000000103';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION '046 RLS: manager cross-org DELETE removed % rows', n; END IF;
END $$;
ROLLBACK;  -- discard the manager's own-org insert; fixture stays canonical

-- ── 5. Option A guarantee: the roster is NOT an access boundary ─
DO $$
DECLARE n int;
BEGIN
  -- manager_a is on P2's roster but NOT P1's — and must still see
  -- both org A projects. If this ever fails, 046's core promise
  -- (display-only, no access change) has been broken.
  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0460000-0000-4000-8000-000000000002', 'role', 'authenticated',
    'app_metadata', json_build_object(
      'organization_id', 'f0460000-0000-4000-8000-0000000000aa',
      'user_role', 'manager'))::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO n FROM projects WHERE id::text LIKE 'f0460000%';
  IF n <> 2 THEN
    RAISE EXCEPTION '046: roster membership changed project visibility (sees %, expected 2)', n;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM projects WHERE id = 'f0460000-0000-4000-8000-000000000101') THEN
    RAISE EXCEPTION '046: user off P1 roster cannot see P1 — roster became an access boundary';
  END IF;
END $$;

-- ── 6. Constraints and referential behavior ──────────────────
DO $$
BEGIN
  BEGIN
    INSERT INTO project_members (project_id, user_id)
    VALUES ('f0460000-0000-4000-8000-000000000101', 'f0460000-0000-4000-8000-000000000003');
    RAISE EXCEPTION '046: duplicate (project_id, user_id) was ALLOWED';
  EXCEPTION WHEN unique_violation THEN NULL;  -- 23505, expected
  END;

  BEGIN
    INSERT INTO project_members (project_id, user_id, project_role)
    VALUES ('f0460000-0000-4000-8000-000000000101', 'f0460000-0000-4000-8000-000000000002', 'owner');
    RAISE EXCEPTION '046: invalid project_role ''owner'' was ALLOWED';
  EXCEPTION WHEN check_violation THEN NULL;  -- 23514, expected
  END;
END $$;

BEGIN;
-- updated_at trigger advances on UPDATE.
UPDATE project_members SET project_role = 'lead'
 WHERE project_id = 'f0460000-0000-4000-8000-000000000101'
   AND user_id   = 'f0460000-0000-4000-8000-000000000003';
DO $$
BEGIN
  IF NOT (SELECT updated_at > created_at FROM project_members
          WHERE project_id = 'f0460000-0000-4000-8000-000000000101'
            AND user_id   = 'f0460000-0000-4000-8000-000000000003') THEN
    RAISE EXCEPTION '046: updated_at trigger did not fire';
  END IF;
END $$;
ROLLBACK;

BEGIN;
-- Deleting a project cascades its roster.
DELETE FROM projects WHERE id = 'f0460000-0000-4000-8000-000000000102';
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM project_members
             WHERE project_id = 'f0460000-0000-4000-8000-000000000102') THEN
    RAISE EXCEPTION '046: project delete left roster rows behind';
  END IF;
END $$;
ROLLBACK;

BEGIN;
-- added_by is SET NULL (losing the adder must not drop the member);
-- user_id is CASCADE (losing the member removes their rows).
-- Throwaway users: only project_members references them, so the
-- deletes exercise exactly these two FKs.
INSERT INTO auth.users (id, aud, role, email) VALUES
  ('f0460000-0000-4000-8000-0000000000e1', 'authenticated', 'authenticated', 'h46-tmp-member@test.local'),
  ('f0460000-0000-4000-8000-0000000000e2', 'authenticated', 'authenticated', 'h46-tmp-adder@test.local');
INSERT INTO organization_members (organization_id, user_id, role, display_name)
VALUES ('f0460000-0000-4000-8000-0000000000aa', 'f0460000-0000-4000-8000-0000000000e1', 'creator', 'H46 Tmp');
INSERT INTO project_members (project_id, user_id, added_by)
VALUES ('f0460000-0000-4000-8000-000000000101',
        'f0460000-0000-4000-8000-0000000000e1',
        'f0460000-0000-4000-8000-0000000000e2');

DELETE FROM auth.users WHERE id = 'f0460000-0000-4000-8000-0000000000e2';
DO $$
DECLARE r record;
BEGIN
  SELECT * INTO r FROM project_members
   WHERE user_id = 'f0460000-0000-4000-8000-0000000000e1';
  IF r IS NULL THEN RAISE EXCEPTION '046: deleting the adder removed the roster row'; END IF;
  IF r.added_by IS NOT NULL THEN RAISE EXCEPTION '046: added_by not nulled on adder deletion'; END IF;
END $$;

DELETE FROM auth.users WHERE id = 'f0460000-0000-4000-8000-0000000000e1';
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM project_members
             WHERE user_id = 'f0460000-0000-4000-8000-0000000000e1') THEN
    RAISE EXCEPTION '046: deleting a user left their roster rows behind';
  END IF;
END $$;
ROLLBACK;
