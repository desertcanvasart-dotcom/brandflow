-- ============================================================
-- 051_edit_reopens_review.sql
--
-- Changing an approved post sends it back to review.
--
-- WHY
--   050 made approval mean something, but the approval covered the task,
--   not the words: a creator could get a post approved and then rewrite
--   it. When a signed-in user below manager changes what will be posted
--   (body, media, hashtags, platform) on an approved or scheduled post,
--   the task returns to in_review.
--
--   Dates are cleared too. Re-approving leads to 'approved', not
--   'scheduled', so a kept date would look scheduled and never go out.
--
--   Managers and admins keep the approval: they could re-approve their
--   own edit anyway. Server code (no auth.uid()) is trusted.
--
--   While the task is 'publishing' the edit is refused. If the platform
--   then rejects the post, its old approval comes back, and it would
--   cover the new words.
--
--   A trigger for the same reason as 050: content is written from several
--   screens and from the REST API.
-- ============================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.reopen_review_on_edit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_status task_status;
BEGIN
  IF auth.uid() IS NULL OR public.has_role('manager') OR OLD.published_at IS NOT NULL THEN
    RETURN NEW;
  END IF;
  -- Saving without changing anything is not an edit.
  IF (NEW.body, NEW.media_urls, NEW.hashtags, NEW.platform)
     IS NOT DISTINCT FROM (OLD.body, OLD.media_urls, OLD.hashtags, OLD.platform) THEN
    RETURN NEW;
  END IF;

  -- Locked, so the cron cannot claim the task between this and the update.
  SELECT status INTO v_status FROM tasks WHERE id = NEW.task_id FOR UPDATE;

  IF v_status = 'publishing' THEN
    RAISE EXCEPTION 'This post is being published right now and cannot be edited' USING ERRCODE = '42501';
  END IF;

  IF v_status IN ('approved', 'scheduled') THEN
    UPDATE tasks SET status = 'in_review' WHERE id = NEW.task_id;
    UPDATE content_items SET scheduled_at = NULL
      WHERE task_id = NEW.task_id AND id <> NEW.id AND published_at IS NULL AND scheduled_at IS NOT NULL;
    NEW.scheduled_at := NULL;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_reopen_review_on_edit ON content_items;
CREATE TRIGGER trg_reopen_review_on_edit
  BEFORE UPDATE OF body, media_urls, hashtags, platform ON content_items
  FOR EACH ROW EXECUTE FUNCTION public.reopen_review_on_edit();

INSERT INTO schema_versions (version) VALUES ('051') ON CONFLICT DO NOTHING;

COMMIT;
