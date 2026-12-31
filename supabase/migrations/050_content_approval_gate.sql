-- ============================================================
-- 050_content_approval_gate.sql
--
-- Only a manager or admin can clear content for publishing.
--
-- WHY A TRIGGER
--   "Approved" is a task status, and many paths write task status: the
--   Kanban, the task panel, scheduling, reorder, and the REST API itself.
--   RLS (002) lets a task's assignee update it, so a creator could
--   approve their own post. A rule kept in one screen would be skipped by
--   the others; here it applies to all of them.
--
-- THE RULE
--   Cleared = approved, scheduled, publishing, published. For a signed-in
--   user below manager:
--     * a task with content cannot move from not-cleared to cleared
--     * a task cannot be created already cleared
--     * content cannot be added to a task that is already cleared, which
--       would put unreviewed copy behind an old approval
--   Moves between cleared statuses stay open, so a creator can still
--   schedule an approved post. Tasks with no content (web builds, say)
--   are unaffected by the first rule.
--
--   Server code on the service role has no auth.uid() and is trusted:
--   the publishing cron, and mutations that make their own check.
--
-- NOT COVERED
--   Editing the copy of an already approved item.
-- ============================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.is_cleared_to_publish(s task_status)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT s::text IN ('approved', 'scheduled', 'publishing', 'published');
$$;

-- SECURITY DEFINER so RLS cannot hide the rows the rule depends on.
CREATE OR REPLACE FUNCTION public.guard_task_approval()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR public.has_role('manager') OR NOT public.is_cleared_to_publish(NEW.status) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    RAISE EXCEPTION 'Only a manager or admin can approve content' USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_cleared_to_publish(OLD.status)
     AND EXISTS (SELECT 1 FROM content_items WHERE task_id = NEW.id) THEN
    RAISE EXCEPTION 'Only a manager or admin can approve content' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_guard_task_approval ON tasks;
CREATE TRIGGER trg_guard_task_approval
  BEFORE INSERT OR UPDATE OF status ON tasks
  FOR EACH ROW EXECUTE FUNCTION public.guard_task_approval();

-- UPDATE OF task_id: moving an item under an approved task is adding it there.
CREATE OR REPLACE FUNCTION public.guard_content_added_to_approved()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR public.has_role('manager') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.task_id = OLD.task_id THEN
    RETURN NEW;
  END IF;
  IF EXISTS (SELECT 1 FROM tasks WHERE id = NEW.task_id AND public.is_cleared_to_publish(status)) THEN
    RAISE EXCEPTION 'This task is already approved. Move it back to review to add content.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_guard_content_added_to_approved ON content_items;
CREATE TRIGGER trg_guard_content_added_to_approved
  BEFORE INSERT OR UPDATE OF task_id ON content_items
  FOR EACH ROW EXECUTE FUNCTION public.guard_content_added_to_approved();

INSERT INTO schema_versions (version) VALUES ('050') ON CONFLICT DO NOTHING;

COMMIT;
