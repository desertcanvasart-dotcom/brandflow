-- ============================================================
-- Fixture for 048_api_key_scopes — applied immediately BEFORE the
-- migration, so a key that predates scopes exists when the column
-- is added. Prefix f0480000.
--   users ..01 admin_a  ..02 manager_a  ..06 admin_b
--   orgs  ..aa org_a  ..bb org_b
--   keys  ..k1 legacy key in org A (created before 048)
-- ============================================================
BEGIN;

INSERT INTO auth.users (id, aud, role, email) VALUES
  ('f0480000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'h48-admin-a@test.local'),
  ('f0480000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'h48-manager-a@test.local'),
  ('f0480000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'h48-admin-b@test.local');

INSERT INTO organizations (id, name, slug) VALUES
  ('f0480000-0000-4000-8000-0000000000aa', 'H48 Org A', 'h48-org-a'),
  ('f0480000-0000-4000-8000-0000000000bb', 'H48 Org B', 'h48-org-b');

INSERT INTO organization_members (organization_id, user_id, role, display_name, is_active) VALUES
  ('f0480000-0000-4000-8000-0000000000aa', 'f0480000-0000-4000-8000-000000000001', 'admin',   'H48 Admin A',   TRUE),
  ('f0480000-0000-4000-8000-0000000000aa', 'f0480000-0000-4000-8000-000000000002', 'manager', 'H48 Manager A', TRUE),
  ('f0480000-0000-4000-8000-0000000000bb', 'f0480000-0000-4000-8000-000000000006', 'admin',   'H48 Admin B',   TRUE);

INSERT INTO api_keys (id, organization_id, created_by, name, key_prefix, key_hash) VALUES
  ('f0480000-0000-4000-8000-0000000000c1', 'f0480000-0000-4000-8000-0000000000aa',
   'f0480000-0000-4000-8000-000000000001', 'H48 legacy', 'ab_live_legacy00', 'h48-legacy-hash');

COMMIT;
