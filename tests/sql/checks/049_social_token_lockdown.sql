-- ============================================================
-- Checks for 049_social_token_lockdown. Prefix f0490000.
--   users ..01 admin_a  ..06 admin_b ; orgs ..aa ..bb
--   brand ..ba (org A) ; connection ..c1 (org A)
-- Admins are the strongest signed-in role: what they cannot do,
-- no other member can.
-- ============================================================
INSERT INTO auth.users (id, aud, role, email) VALUES
  ('f0490000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'h49-a@test.local'),
  ('f0490000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'h49-b@test.local');
INSERT INTO organizations (id, name, slug) VALUES
  ('f0490000-0000-4000-8000-0000000000aa', 'H49 A', 'h49-a'),
  ('f0490000-0000-4000-8000-0000000000bb', 'H49 B', 'h49-b');
INSERT INTO organization_members (organization_id, user_id, role, display_name) VALUES
  ('f0490000-0000-4000-8000-0000000000aa', 'f0490000-0000-4000-8000-000000000001', 'admin', 'A'),
  ('f0490000-0000-4000-8000-0000000000bb', 'f0490000-0000-4000-8000-000000000006', 'admin', 'B');
INSERT INTO brands (id, organization_id, name, slug) VALUES
  ('f0490000-0000-4000-8000-0000000000ba', 'f0490000-0000-4000-8000-0000000000aa', 'H49 Brand', 'h49-brand');
INSERT INTO social_connections (id, organization_id, brand_id, platform, access_token, page_access_token, platform_user_id) VALUES
  ('f0490000-0000-4000-8000-0000000000c1', 'f0490000-0000-4000-8000-0000000000aa',
   'f0490000-0000-4000-8000-0000000000ba', 'facebook', 'SECRET', 'SECRET', 'fb-1');

DO $$
DECLARE n int; col text; stmt text;
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0490000-0000-4000-8000-000000000001', 'role', 'authenticated',
    'app_metadata', json_build_object('organization_id', 'f0490000-0000-4000-8000-0000000000aa', 'user_role', 'admin'))::text, true);
  SET LOCAL ROLE authenticated;

  -- Display columns still work for the owning org.
  SELECT count(*) INTO n FROM (SELECT id, platform, platform_page_name, is_active FROM social_connections
    WHERE id = 'f0490000-0000-4000-8000-0000000000c1') s;
  IF n <> 1 THEN RAISE EXCEPTION '049: org admin cannot see its own connection'; END IF;

  -- Tokens do not, one by one, nor through *.
  FOREACH col IN ARRAY ARRAY['access_token', 'refresh_token', 'page_access_token', '*'] LOOP
    BEGIN
      EXECUTE format('SELECT %s FROM social_connections', CASE col WHEN '*' THEN '*' ELSE quote_ident(col) END);
      RAISE EXCEPTION '049: signed-in user can read %', col;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;

  -- No writes of any kind.
  FOREACH stmt IN ARRAY ARRAY[
    'UPDATE social_connections SET is_active = false',
    'DELETE FROM social_connections',
    'INSERT INTO social_connections (organization_id, brand_id, platform, access_token, platform_user_id) VALUES (''f0490000-0000-4000-8000-0000000000aa'', ''f0490000-0000-4000-8000-0000000000ba'', ''instagram'', ''x'', ''x'')'
  ] LOOP
    BEGIN
      EXECUTE stmt;
      RAISE EXCEPTION '049: signed-in user could run: %', stmt;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;
  RESET ROLE;

  -- Another org sees nothing.
  PERFORM set_config('request.jwt.claims', json_build_object(
    'sub', 'f0490000-0000-4000-8000-000000000006', 'role', 'authenticated',
    'app_metadata', json_build_object('organization_id', 'f0490000-0000-4000-8000-0000000000bb', 'user_role', 'admin'))::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(id) INTO n FROM social_connections WHERE id::text LIKE 'f0490000%';
  IF n <> 0 THEN RAISE EXCEPTION '049: org B sees org A''s connection'; END IF;
  RESET ROLE;

  -- The server still can.
  SET LOCAL ROLE service_role;
  PERFORM access_token, page_access_token FROM social_connections WHERE id = 'f0490000-0000-4000-8000-0000000000c1';
  RESET ROLE;
END $$;
