-- ============================================================
-- Fixture for 047_standing_projects — applied by the harness
-- immediately BEFORE the migration, so the new column and its
-- constraint are added over pre-existing projects of every status.
--
-- Two orgs, one brand each, plus a second brand in org A, and one
-- pre-existing project in each status the CHECK must tolerate when
-- is_standing defaults to FALSE.
--
-- All ids carry the f0470000 prefix.
-- ============================================================
BEGIN;

INSERT INTO auth.users (id, aud, role, email) VALUES
  ('f0470000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'h47-admin-a@test.local'),
  ('f0470000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'h47-admin-b@test.local');

INSERT INTO organizations (id, name, slug) VALUES
  ('f0470000-0000-4000-8000-0000000000aa', 'Harness Org A47', 'h47-org-a'),
  ('f0470000-0000-4000-8000-0000000000bb', 'Harness Org B47', 'h47-org-b');

INSERT INTO organization_members (organization_id, user_id, role, display_name, is_active) VALUES
  ('f0470000-0000-4000-8000-0000000000aa', 'f0470000-0000-4000-8000-000000000001', 'admin', 'H47 Admin A', TRUE),
  ('f0470000-0000-4000-8000-0000000000bb', 'f0470000-0000-4000-8000-000000000006', 'admin', 'H47 Admin B', TRUE);

INSERT INTO brands (id, organization_id, name, slug) VALUES
  ('f0470000-0000-4000-8000-0000000000ba', 'f0470000-0000-4000-8000-0000000000aa', 'H47 Brand A1', 'h47-brand-a1'),
  ('f0470000-0000-4000-8000-0000000000bc', 'f0470000-0000-4000-8000-0000000000aa', 'H47 Brand A2', 'h47-brand-a2'),
  ('f0470000-0000-4000-8000-0000000000cb', 'f0470000-0000-4000-8000-0000000000bb', 'H47 Brand B',  'h47-brand-b');

-- Pre-existing, non-standing projects in non-active statuses and a
-- non-content_ops type: the new CHECK must leave all of them valid.
INSERT INTO projects (id, organization_id, brand_id, type, name, slug, status, created_by) VALUES
  ('f0470000-0000-4000-8000-000000000101', 'f0470000-0000-4000-8000-0000000000aa',
   'f0470000-0000-4000-8000-0000000000ba', 'content_ops', 'H47 Done', 'h47-done', 'completed',
   'f0470000-0000-4000-8000-000000000001'),
  ('f0470000-0000-4000-8000-000000000102', 'f0470000-0000-4000-8000-0000000000aa',
   'f0470000-0000-4000-8000-0000000000ba', 'full_service', 'H47 Full', 'h47-full', 'paused',
   'f0470000-0000-4000-8000-000000000001');

COMMIT;
