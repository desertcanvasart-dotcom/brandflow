-- ============================================================
-- Checks for 048_api_key_scopes. Fixture: tests/sql/fixtures/048.
--   users ..01 admin_a  ..02 manager_a  ..06 admin_b
--   orgs  ..aa org_a  ..bb org_b
--   keys  ..c1 legacy (pre-048)  ..c2 scoped (created here)
-- ============================================================

-- ── 1. A key that predates scopes has none ───────────────────
DO $$
BEGIN
  IF (SELECT scopes FROM api_keys WHERE id = 'f0480000-0000-4000-8000-0000000000c1') <> '{}'::text[] THEN
    RAISE EXCEPTION '048: a pre-existing key was given scopes';
  END IF;
END $$;

-- ── 2. Known scopes accepted, unknown refused ────────────────
INSERT INTO api_keys (id, organization_id, created_by, name, key_prefix, key_hash, scopes) VALUES
  ('f0480000-0000-4000-8000-0000000000c2', 'f0480000-0000-4000-8000-0000000000aa',
   'f0480000-0000-4000-8000-000000000001', 'H48 agent', 'ab_live_agent000', 'h48-agent-hash',
   ARRAY['content:write', 'brand:read']);

DO $$
BEGIN
  BEGIN
    UPDATE api_keys SET scopes = ARRAY['content:write', 'admin:all']
     WHERE id = 'f0480000-0000-4000-8000-0000000000c2';
    RAISE EXCEPTION '048: an unknown scope was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE api_keys SET scopes = NULL WHERE id = 'f0480000-0000-4000-8000-0000000000c2';
    RAISE EXCEPTION '048: NULL scopes were accepted';
  EXCEPTION WHEN not_null_violation THEN NULL;
  END;
END $$;

-- ── 3. RLS: keys stay visible only to their own org's admins ──
DO $$
DECLARE n int;
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0480000-0000-4000-8000-000000000006', 'role', 'authenticated',
    'app_metadata', json_build_object(
      'organization_id', 'f0480000-0000-4000-8000-0000000000bb', 'user_role', 'admin'))::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM api_keys WHERE id::text LIKE 'f0480000%';
  IF n <> 0 THEN RAISE EXCEPTION '048 RLS: org B admin sees % of org A''s keys', n; END IF;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0480000-0000-4000-8000-000000000002', 'role', 'authenticated',
    'app_metadata', json_build_object(
      'organization_id', 'f0480000-0000-4000-8000-0000000000aa', 'user_role', 'manager'))::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM api_keys WHERE id::text LIKE 'f0480000%';
  IF n <> 0 THEN RAISE EXCEPTION '048 RLS: a manager sees % API keys (admin only)', n; END IF;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0480000-0000-4000-8000-000000000001', 'role', 'authenticated',
    'app_metadata', json_build_object(
      'organization_id', 'f0480000-0000-4000-8000-0000000000aa', 'user_role', 'admin'))::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM api_keys WHERE id::text LIKE 'f0480000%';
  IF n <> 2 THEN RAISE EXCEPTION '048 RLS: org A admin sees % keys, expected 2', n; END IF;
  RESET ROLE;
END $$;
