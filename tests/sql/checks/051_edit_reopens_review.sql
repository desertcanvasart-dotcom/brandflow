-- ============================================================
-- Checks for 051_edit_reopens_review. Prefix f0510000.
--   users ..01 manager ..02 creator ; tasks ..11 scheduled (2 items)
--   ..12 publishing ; items ..c1 ..c2 on ..11, ..c3 on ..12
-- ============================================================
INSERT INTO auth.users (id, aud, role, email) VALUES
  ('f0510000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'h51-m@test.local'),
  ('f0510000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'h51-c@test.local');
INSERT INTO organizations (id, name, slug) VALUES ('f0510000-0000-4000-8000-0000000000aa', 'H51', 'h51');
INSERT INTO organization_members (organization_id, user_id, role, display_name) VALUES
  ('f0510000-0000-4000-8000-0000000000aa', 'f0510000-0000-4000-8000-000000000001', 'manager', 'M'),
  ('f0510000-0000-4000-8000-0000000000aa', 'f0510000-0000-4000-8000-000000000002', 'creator', 'C');
INSERT INTO brands (id, organization_id, name, slug) VALUES
  ('f0510000-0000-4000-8000-0000000000ba', 'f0510000-0000-4000-8000-0000000000aa', 'H51', 'h51');
INSERT INTO projects (id, organization_id, brand_id, type, name, slug, created_by) VALUES
  ('f0510000-0000-4000-8000-00000000009a', 'f0510000-0000-4000-8000-0000000000aa', 'f0510000-0000-4000-8000-0000000000ba',
   'content_ops', 'H51', 'h51', 'f0510000-0000-4000-8000-000000000001');
-- Not assigned to the creator: RLS alone would not let them touch the task.
INSERT INTO tasks (id, project_id, title, status, created_by) VALUES
  ('f0510000-0000-4000-8000-000000000011', 'f0510000-0000-4000-8000-00000000009a', 't', 'scheduled', 'f0510000-0000-4000-8000-000000000001'),
  ('f0510000-0000-4000-8000-000000000012', 'f0510000-0000-4000-8000-00000000009a', 't', 'publishing', 'f0510000-0000-4000-8000-000000000001');
INSERT INTO content_items (id, task_id, platform, body, scheduled_at) VALUES
  ('f0510000-0000-4000-8000-0000000000c1', 'f0510000-0000-4000-8000-000000000011', 'facebook', 'a', '2030-01-01'),
  ('f0510000-0000-4000-8000-0000000000c2', 'f0510000-0000-4000-8000-000000000011', 'instagram', 'b', '2030-01-01'),
  ('f0510000-0000-4000-8000-0000000000c3', 'f0510000-0000-4000-8000-000000000012', 'facebook', 'c', '2030-01-01');

DO $$
DECLARE st text; n int; stmt text;
  creator text := json_build_object('sub', 'f0510000-0000-4000-8000-000000000002', 'role', 'authenticated',
    'app_metadata', json_build_object('organization_id', 'f0510000-0000-4000-8000-0000000000aa', 'user_role', 'creator'))::text;
  manager text := json_build_object('sub', 'f0510000-0000-4000-8000-000000000001', 'role', 'authenticated',
    'app_metadata', json_build_object('organization_id', 'f0510000-0000-4000-8000-0000000000aa', 'user_role', 'manager'))::text;
BEGIN
  -- Saving unchanged copy keeps approval; so does a manager's edit.
  PERFORM set_config('request.jwt.claims', creator, true); SET LOCAL ROLE authenticated;
  UPDATE content_items SET body = 'a', platform = 'facebook' WHERE id = 'f0510000-0000-4000-8000-0000000000c1';
  PERFORM set_config('request.jwt.claims', manager, true);
  UPDATE content_items SET body = 'a2' WHERE id = 'f0510000-0000-4000-8000-0000000000c1';
  SELECT status INTO st FROM tasks WHERE id = 'f0510000-0000-4000-8000-000000000011';
  IF st <> 'scheduled' THEN RAISE EXCEPTION '051: approval lost without a creator edit (%)', st; END IF;

  -- Each kind of real change by a creator reopens review.
  PERFORM set_config('request.jwt.claims', creator, true);
  FOREACH stmt IN ARRAY ARRAY['body = ''new''', 'media_urls = ARRAY[''x'']', 'hashtags = ARRAY[''#x'']', 'platform = ''linkedin'''] LOOP
    RESET ROLE;
    PERFORM set_config('request.jwt.claims', '{}', true);
    UPDATE tasks SET status = 'scheduled' WHERE id = 'f0510000-0000-4000-8000-000000000011';
    UPDATE content_items SET scheduled_at = '2030-01-01' WHERE task_id = 'f0510000-0000-4000-8000-000000000011';
    PERFORM set_config('request.jwt.claims', creator, true); SET LOCAL ROLE authenticated;
    EXECUTE format('UPDATE content_items SET %s WHERE id = ''f0510000-0000-4000-8000-0000000000c1''', stmt);
    SELECT status INTO st FROM tasks WHERE id = 'f0510000-0000-4000-8000-000000000011';
    IF st <> 'in_review' THEN RAISE EXCEPTION '051: % left the post %', stmt, st; END IF;
    SELECT count(*) INTO n FROM content_items WHERE task_id = 'f0510000-0000-4000-8000-000000000011' AND scheduled_at IS NOT NULL;
    IF n <> 0 THEN RAISE EXCEPTION '051: % left % dates behind', stmt, n; END IF;
  END LOOP;

  -- Mid-publish edits are refused.
  BEGIN
    UPDATE content_items SET body = 'sneaky' WHERE id = 'f0510000-0000-4000-8000-0000000000c3';
    RAISE EXCEPTION '051: edited a post while it was publishing';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
END $$;
