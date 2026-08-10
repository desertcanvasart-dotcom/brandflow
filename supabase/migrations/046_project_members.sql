-- ============================================================
-- 046_project_members.sql
--
-- Gives a project an explicit roster.
--
-- WHAT WAS THERE BEFORE
--   Nothing. Membership stopped at the organization
--   (organization_members, 001), and the only link between a person
--   and a project was tasks.assignee_id. So the Team tab on a
--   project listed EVERY active org member and merely overlaid each
--   one's task count, and the avatars on the projects list were
--   derived from the distinct set of task assignees
--   (project.listStats). "Who is on this project" was inferred from
--   who had already been handed work, and could not be stated at
--   all before the work existed.
--
-- WHAT THIS IS — AND WHAT IT DELIBERATELY IS NOT
--   A roster, not an access boundary. RLS on projects, and on the
--   phases / tasks / content / deliverables / comments chain that
--   resolves through project_id, is UNCHANGED by this migration:
--   every org member can still read every project in their own org,
--   exactly as in 002. Nothing in this table can hide a project from
--   anyone. It exists to drive display, assignee pickers, filtering
--   and workload.
--
--   Turning it into a real access boundary is a separate and much
--   larger migration — it has to rewrite the SELECT policy on
--   projects and on every table hanging off it, and it interacts
--   with the brand isolation work in 044/045. The shape below is
--   chosen so that change stays additive rather than a rewrite:
--   project_role exists from day one, and the intended widening
--   clause is
--
--     organization_id = public.org_id()
--     AND (
--       NOT EXISTS (SELECT 1 FROM project_members pm
--                    WHERE pm.project_id = projects.id)
--       OR EXISTS (SELECT 1 FROM project_members pm
--                   WHERE pm.project_id = projects.id
--                     AND pm.user_id = auth.uid())
--     )
--
--   — an empty roster means "everyone", so switching the boundary on
--   can never black out a project nobody has staffed yet. The
--   application already follows that same empty-roster-means-
--   everyone rule today, in projectMember.listAssignable, so the
--   pickers behave identically before and after such a change.
--
-- CLIENTS
--   No client policy is added. 002 and 033 grant portal clients
--   brand-scoped read on projects, tasks and deliverables; the
--   internal staffing of a project is not part of what a client is
--   shown, so the roster stays invisible to them by default.
-- ============================================================

BEGIN;

CREATE TABLE IF NOT EXISTS project_members (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  project_role TEXT NOT NULL DEFAULT 'member'
                 CHECK (project_role IN ('lead', 'member')),
  -- Nullable, and SET NULL rather than CASCADE: losing the person who
  -- did the adding must never silently drop someone off a roster.
  added_by     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (project_id, user_id)
);

COMMENT ON TABLE project_members IS
  'Explicit per-project roster. Display and assignment only — RLS access to projects remains organization-wide (see the header of 046).';

CREATE INDEX IF NOT EXISTS idx_project_members_project ON project_members(project_id);
CREATE INDEX IF NOT EXISTS idx_project_members_user    ON project_members(user_id);

-- Reuses the update_updated_at() trigger function defined in 001.
DROP TRIGGER IF EXISTS set_project_members_updated_at ON project_members;
CREATE TRIGGER set_project_members_updated_at
  BEFORE UPDATE ON project_members
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── RLS ───────────────────────────────────────────────────────
ALTER TABLE project_members ENABLE ROW LEVEL SECURITY;

-- Read follows project visibility: if you can see the project, you can
-- see who is on it. Deliberately not narrowed to your own membership —
-- a roster nobody but its members can read is useless for assignment.
DROP POLICY IF EXISTS "Org members can view project members" ON project_members;
CREATE POLICY "Org members can view project members"
  ON project_members FOR SELECT
  USING (
    project_id IN (SELECT id FROM projects WHERE organization_id = public.org_id())
  );

-- Writes match the project itself: managers+ create and update projects
-- (002), so managers+ staff them.
DROP POLICY IF EXISTS "Managers+ can add project members" ON project_members;
CREATE POLICY "Managers+ can add project members"
  ON project_members FOR INSERT
  WITH CHECK (
    project_id IN (SELECT id FROM projects WHERE organization_id = public.org_id())
    AND public.has_role('manager')
  );

DROP POLICY IF EXISTS "Managers+ can update project members" ON project_members;
CREATE POLICY "Managers+ can update project members"
  ON project_members FOR UPDATE
  USING (
    project_id IN (SELECT id FROM projects WHERE organization_id = public.org_id())
    AND public.has_role('manager')
  );

DROP POLICY IF EXISTS "Managers+ can remove project members" ON project_members;
CREATE POLICY "Managers+ can remove project members"
  ON project_members FOR DELETE
  USING (
    project_id IN (SELECT id FROM projects WHERE organization_id = public.org_id())
    AND public.has_role('manager')
  );

-- ── Backfill ──────────────────────────────────────────────────
-- Seed each roster from the team the project already has in practice,
-- so no project opens with an empty Team tab on the day this ships.
--
-- Only ACTIVE members of the project's OWN organization are seeded.
-- tasks.assignee_id is an unconstrained FK to auth.users, so a task
-- assigned to someone since deactivated or moved out of the org would
-- otherwise seed a roster entry the org can no longer manage.
INSERT INTO project_members (project_id, user_id, project_role, added_by)
SELECT DISTINCT t.project_id, t.assignee_id, 'member'::text, p.created_by
FROM tasks t
JOIN projects p
  ON p.id = t.project_id
JOIN organization_members om
  ON om.user_id = t.assignee_id
 AND om.organization_id = p.organization_id
WHERE t.assignee_id IS NOT NULL
  AND om.is_active
ON CONFLICT (project_id, user_id) DO NOTHING;

-- The creator is the one person who is on a project by definition, even
-- one with no tasks yet. Runs second so it can promote a creator the
-- pass above already seeded as a plain member.
INSERT INTO project_members (project_id, user_id, project_role, added_by)
SELECT p.id, p.created_by, 'lead'::text, p.created_by
FROM projects p
JOIN organization_members om
  ON om.user_id = p.created_by
 AND om.organization_id = p.organization_id
WHERE om.is_active
ON CONFLICT (project_id, user_id) DO UPDATE SET project_role = 'lead';

INSERT INTO schema_versions (version) VALUES ('046') ON CONFLICT DO NOTHING;

COMMIT;
