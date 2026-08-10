-- ============================================================
-- Fixture for 046_project_members — applied by the harness
-- immediately BEFORE the migration runs, so its backfill executes
-- against realistic pre-existing data.
--
-- Every branch of the backfill gets a case:
--   * plain assignee                 -> seeded as member
--   * duplicate assignee (2 tasks)   -> one row, not two
--   * creator who also holds a task  -> seeded by pass 1, PROMOTED
--                                       to lead by pass 2
--   * deactivated org member         -> excluded
--   * assignee with no org row       -> excluded
--   * second org                     -> isolation in checks/
--
-- All ids carry the f0460000 prefix so checks/046 can reference
-- them and nothing else can collide.
-- ============================================================
BEGIN;

INSERT INTO auth.users (id, aud, role, email) VALUES
  ('f0460000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'h46-admin-a@test.local'),
  ('f0460000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'h46-manager-a@test.local'),
  ('f0460000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'h46-creator-a@test.local'),
  ('f0460000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'h46-inactive-a@test.local'),
  ('f0460000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'h46-ghost@test.local'),
  ('f0460000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'h46-admin-b@test.local');

INSERT INTO organizations (id, name, slug) VALUES
  ('f0460000-0000-4000-8000-0000000000aa', 'Harness Org A', 'h46-org-a'),
  ('f0460000-0000-4000-8000-0000000000bb', 'Harness Org B', 'h46-org-b');

-- 'ghost' (…05) deliberately gets NO organization_members row.
INSERT INTO organization_members (organization_id, user_id, role, display_name, is_active) VALUES
  ('f0460000-0000-4000-8000-0000000000aa', 'f0460000-0000-4000-8000-000000000001', 'admin',   'H46 Admin A',   TRUE),
  ('f0460000-0000-4000-8000-0000000000aa', 'f0460000-0000-4000-8000-000000000002', 'manager', 'H46 Manager A', TRUE),
  ('f0460000-0000-4000-8000-0000000000aa', 'f0460000-0000-4000-8000-000000000003', 'creator', 'H46 Creator A', TRUE),
  ('f0460000-0000-4000-8000-0000000000aa', 'f0460000-0000-4000-8000-000000000004', 'creator', 'H46 Inactive A', FALSE),
  ('f0460000-0000-4000-8000-0000000000bb', 'f0460000-0000-4000-8000-000000000006', 'admin',   'H46 Admin B',   TRUE);

INSERT INTO brands (id, organization_id, name, slug) VALUES
  ('f0460000-0000-4000-8000-0000000000ba', 'f0460000-0000-4000-8000-0000000000aa', 'H46 Brand A', 'h46-brand-a'),
  ('f0460000-0000-4000-8000-0000000000cb', 'f0460000-0000-4000-8000-0000000000bb', 'H46 Brand B', 'h46-brand-b');

-- content_ops on purpose: web_build would invite the 031 phase
-- trigger into a fixture that is about rosters, not workflows.
INSERT INTO projects (id, organization_id, brand_id, type, name, slug, created_by) VALUES
  ('f0460000-0000-4000-8000-000000000101', 'f0460000-0000-4000-8000-0000000000aa',
   'f0460000-0000-4000-8000-0000000000ba', 'content_ops', 'H46 P1', 'h46-p1',
   'f0460000-0000-4000-8000-000000000001'),
  ('f0460000-0000-4000-8000-000000000102', 'f0460000-0000-4000-8000-0000000000aa',
   'f0460000-0000-4000-8000-0000000000ba', 'content_ops', 'H46 P2', 'h46-p2',
   'f0460000-0000-4000-8000-000000000002'),
  ('f0460000-0000-4000-8000-000000000103', 'f0460000-0000-4000-8000-0000000000bb',
   'f0460000-0000-4000-8000-0000000000cb', 'content_ops', 'H46 P3', 'h46-p3',
   'f0460000-0000-4000-8000-000000000006');

INSERT INTO tasks (project_id, title, assignee_id, created_by) VALUES
  -- P1: one good assignee, one deactivated, one org-less, one unassigned
  ('f0460000-0000-4000-8000-000000000101', 'P1 to creator',  'f0460000-0000-4000-8000-000000000003', 'f0460000-0000-4000-8000-000000000001'),
  ('f0460000-0000-4000-8000-000000000101', 'P1 to inactive', 'f0460000-0000-4000-8000-000000000004', 'f0460000-0000-4000-8000-000000000001'),
  ('f0460000-0000-4000-8000-000000000101', 'P1 to ghost',    'f0460000-0000-4000-8000-000000000005', 'f0460000-0000-4000-8000-000000000001'),
  ('f0460000-0000-4000-8000-000000000101', 'P1 unassigned',  NULL,                                   'f0460000-0000-4000-8000-000000000001'),
  -- P2: duplicate assignee + creator-who-also-holds-a-task (promotion)
  ('f0460000-0000-4000-8000-000000000102', 'P2 to creator A', 'f0460000-0000-4000-8000-000000000003', 'f0460000-0000-4000-8000-000000000002'),
  ('f0460000-0000-4000-8000-000000000102', 'P2 to creator B', 'f0460000-0000-4000-8000-000000000003', 'f0460000-0000-4000-8000-000000000002'),
  ('f0460000-0000-4000-8000-000000000102', 'P2 to manager',   'f0460000-0000-4000-8000-000000000002', 'f0460000-0000-4000-8000-000000000002');

COMMIT;
