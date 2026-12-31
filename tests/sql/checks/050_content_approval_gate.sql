-- ============================================================
-- Checks for 050_content_approval_gate. Prefix f0500000.
--   users ..01 manager  ..02 creator ; org ..aa ; brand ..ba ; project ..9a
--   tasks (all assigned to the creator, so RLS lets them update):
--     ..11 in_review with content   ..12 approved with content
--     ..13 in_review, no content
-- ============================================================
INSERT INTO auth.users (id, aud, role, email) VALUES
  ('f0500000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'h50-m@test.local'),
  ('f0500000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'h50-c@test.local');
INSERT INTO organizations (id, name, slug) VALUES ('f0500000-0000-4000-8000-0000000000aa', 'H50', 'h50');
INSERT INTO organization_members (organization_id, user_id, role, display_name) VALUES
  ('f0500000-0000-4000-8000-0000000000aa', 'f0500000-0000-4000-8000-000000000001', 'manager', 'M'),
  ('f0500000-0000-4000-8000-0000000000aa', 'f0500000-0000-4000-8000-000000000002', 'creator', 'C');
INSERT INTO brands (id, organization_id, name, slug) VALUES
  ('f0500000-0000-4000-8000-0000000000ba', 'f0500000-0000-4000-8000-0000000000aa', 'H50', 'h50');
INSERT INTO projects (id, organization_id, brand_id, type, name, slug, created_by) VALUES
  ('f0500000-0000-4000-8000-00000000009a', 'f0500000-0000-4000-8000-0000000000aa', 'f0500000-0000-4000-8000-0000000000ba',
   'content_ops', 'H50', 'h50', 'f0500000-0000-4000-8000-000000000001');
INSERT INTO tasks (id, project_id, title, status, assignee_id, created_by) VALUES
  ('f0500000-0000-4000-8000-000000000011', 'f0500000-0000-4000-8000-00000000009a', 'review', 'in_review', 'f0500000-0000-4000-8000-000000000002', 'f0500000-0000-4000-8000-000000000001'),
  ('f0500000-0000-4000-8000-000000000012', 'f0500000-0000-4000-8000-00000000009a', 'approved', 'approved', 'f0500000-0000-4000-8000-000000000002', 'f0500000-0000-4000-8000-000000000001'),
  ('f0500000-0000-4000-8000-000000000013', 'f0500000-0000-4000-8000-00000000009a', 'no content', 'in_review', 'f0500000-0000-4000-8000-000000000002', 'f0500000-0000-4000-8000-000000000001');
INSERT INTO content_items (id, task_id, platform, body) VALUES
  ('f0500000-0000-4000-8000-0000000000c1', 'f0500000-0000-4000-8000-000000000011', 'facebook', 'x'),
  ('f0500000-0000-4000-8000-0000000000c2', 'f0500000-0000-4000-8000-000000000012', 'facebook', 'x');

DO $$
DECLARE n int; s text; stmt text;
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', 'f0500000-0000-4000-8000-000000000002', 'role', 'authenticated',
    'app_metadata', json_build_object('organization_id', 'f0500000-0000-4000-8000-0000000000aa', 'user_role', 'creator'))::text, true);
  SET LOCAL ROLE authenticated;

  -- A creator cannot clear their own post, to any cleared status.
  FOREACH s IN ARRAY ARRAY['approved', 'scheduled', 'publishing', 'published'] LOOP
    BEGIN
      EXECUTE format('UPDATE tasks SET status = %L WHERE id = ''f0500000-0000-4000-8000-000000000011''', s);
      RAISE EXCEPTION '050: a creator moved their post to %', s;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;

  -- Nor get there by the side doors.
  FOREACH stmt IN ARRAY ARRAY[
    'INSERT INTO tasks (project_id, title, status, created_by) VALUES (''f0500000-0000-4000-8000-00000000009a'', ''t'', ''approved'', ''f0500000-0000-4000-8000-000000000002'')',
    'INSERT INTO content_items (task_id, platform, body) VALUES (''f0500000-0000-4000-8000-000000000012'', ''facebook'', ''new'')',
    'UPDATE content_items SET task_id = ''f0500000-0000-4000-8000-000000000012'' WHERE id = ''f0500000-0000-4000-8000-0000000000c1'''
  ] LOOP
    BEGIN
      EXECUTE stmt;
      RAISE EXCEPTION '050: a creator could run: %', stmt;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;

  -- Ordinary work still flows. Row counts, because RLS refuses silently.
  UPDATE tasks SET status = 'scheduled' WHERE id = 'f0500000-0000-4000-8000-000000000012';
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 1 THEN RAISE EXCEPTION '050: a creator cannot schedule an approved post'; END IF;
  UPDATE tasks SET status = 'approved' WHERE id = 'f0500000-0000-4000-8000-000000000013';
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 1 THEN RAISE EXCEPTION '050: a task without content was blocked'; END IF;
  UPDATE tasks SET status = 'in_progress' WHERE id = 'f0500000-0000-4000-8000-000000000011';
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 1 THEN RAISE EXCEPTION '050: a creator cannot move work back'; END IF;
  INSERT INTO content_items (task_id, platform, body) VALUES ('f0500000-0000-4000-8000-000000000011', 'facebook', 'draft');
  RESET ROLE;

  -- A manager approves.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', 'f0500000-0000-4000-8000-000000000001', 'role', 'authenticated',
    'app_metadata', json_build_object('organization_id', 'f0500000-0000-4000-8000-0000000000aa', 'user_role', 'manager'))::text, true);
  SET LOCAL ROLE authenticated;
  UPDATE tasks SET status = 'approved' WHERE id = 'f0500000-0000-4000-8000-000000000011';
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 1 THEN RAISE EXCEPTION '050: a manager cannot approve'; END IF;
  RESET ROLE;

  -- Server code (no signed-in user) is trusted, as the cron needs.
  PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
  SET LOCAL ROLE service_role;
  UPDATE tasks SET status = 'in_review' WHERE id = 'f0500000-0000-4000-8000-000000000011';
  UPDATE tasks SET status = 'publishing' WHERE id = 'f0500000-0000-4000-8000-000000000011';
  RESET ROLE;
END $$;
