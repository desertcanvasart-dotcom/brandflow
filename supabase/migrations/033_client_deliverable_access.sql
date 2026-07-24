-- ============================================================
-- 033_client_deliverable_access.sql
--
-- Lets portal clients read the deliverables they are being asked
-- to review.
--
-- THE PROBLEM
--   `deliverables` had exactly one SELECT policy, scoped to the
--   owning organization:
--
--     task_id IN (SELECT t.id FROM tasks t JOIN projects p ...
--                 WHERE p.organization_id = public.org_id())
--
--   A portal client signs up through /signup, which creates THEIR
--   OWN organization — so public.org_id() is never the agency's
--   org and the policy can never match for them. Clients therefore
--   could not read deliverables at all, which is why the portal
--   review queue showed only a task title and description: the
--   design, mockup or file under review was invisible.
--
-- THE FIX
--   Add a client-side SELECT policy mirroring the ones already in
--   place for tasks (002, "Clients can view tasks for their
--   brands") and comments ("Clients can view non-internal
--   comments"): visibility follows brand access, granted per brand
--   in client_access and resolved by the existing
--   public.client_brand_ids() helper.
--
-- SCOPE OF THE GRANT — deliberate
--   Visibility is gated on the BRAND, not on deliverables.status.
--   status defaults to 'draft' (001) and is an internal workflow
--   field teams often leave untouched, so gating on it would make
--   the portal appear empty in exactly the common case. The real
--   act of sharing is a human moving the task to 'client_review',
--   and portal.getContentQueue already filters on that. This
--   matches how tasks and comments behave today: RLS grants by
--   brand, the application query narrows to what is being
--   reviewed.
--
--   SELECT only. Clients cannot insert, update or delete
--   deliverables — the existing "Creators+ can manage
--   deliverables" policy still governs writes.
-- ============================================================

BEGIN;

DROP POLICY IF EXISTS "Clients can view deliverables for their brands" ON deliverables;

CREATE POLICY "Clients can view deliverables for their brands"
  ON deliverables FOR SELECT
  USING (
    task_id IN (
      SELECT t.id FROM tasks t
      JOIN projects p ON p.id = t.project_id
      WHERE p.brand_id IN (SELECT public.client_brand_ids())
    )
  );

COMMIT;
