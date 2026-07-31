-- ============================================================
-- 031_website_build_workflow.sql
--
-- Schema for the website-build workflow: the org-keyed checklist
-- table, the phase-seeding trigger, and its RLS.
--
-- PORTABLE ON PURPOSE. This file previously also carried one
-- tenant's methodology as seed data, and reached for psql
-- meta-commands (\set, \if) to take an org slug. Those are client
-- syntax, not SQL — so `supabase db push` and `supabase start`
-- could not parse the file at all, and a from-scratch rebuild of
-- the database aborted here and rolled the whole stack back. The
-- chain was therefore unreplayable, which is why environments
-- drifted and later migrations were applied by hand.
--
-- The seed data now lives in supabase/seeds/website_build_example_org.sql
-- and is run deliberately, per tenant, with psql -v org_slug=...
-- That matches what it always was: one customer's six-phase
-- methodology to be copied for a new tenant, never applied globally.
--
-- Every statement below is idempotent, so re-running this against
-- a database where the original 031 already ran is a no-op.
-- ============================================================

BEGIN;
-- ------------------------------------------------------------
-- Section 0 — remediate any prior SINGLE-TENANT draft (migration
-- 030), if it was ever applied to this database.
--
-- 030 was superseded by this migration and removed from history.
-- On a database that NEVER ran 030 every check below is a no-op,
-- so a clean shared default is left BYTE-FOR-BYTE UNTOUCHED. On a
-- database where 030 HAD been applied, this reverses its three
-- single-tenant changes so the end state is identical either way:
--   1. an org-less phase_task_templates table (wrong shape),
--   2. its global "read all" RLS policy (cross-tenant leak),
--   3. the mutated shared system-default web_build template.
-- ------------------------------------------------------------
DO $$
DECLARE
  v_restored INTEGER;
BEGIN
  -- (1)+(2) Old table / permissive policy from 030
  IF EXISTS (SELECT 1 FROM information_schema.tables
             WHERE table_schema = 'public' AND table_name = 'phase_task_templates') THEN
    DROP POLICY IF EXISTS "phase_task_templates_read" ON public.phase_task_templates;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'phase_task_templates'
                     AND column_name = 'organization_id') THEN
      DROP TABLE public.phase_task_templates CASCADE;
      RAISE NOTICE '030 remediation: dropped single-tenant phase_task_templates (no organization_id).';
    END IF;
  END IF;

  -- (3) Restore the shared system-default web_build row to canonical
  -- 004 content, but ONLY if it carries 030's fingerprint. On a clean
  -- default (name = 'Web Build Default') this matches 0 rows and the
  -- row is never touched.
  UPDATE workflow_templates
     SET name = 'Web Build Default',
         stages = '[
           {"name": "Discovery",    "order": 0, "color": "#6B7280", "status": "not_started"},
           {"name": "Wireframe",    "order": 1, "color": "#3B82F6", "status": "not_started"},
           {"name": "Design",       "order": 2, "color": "#8B5CF6", "status": "not_started"},
           {"name": "Development",  "order": 3, "color": "#F59E0B", "status": "not_started"},
           {"name": "Testing",      "order": 4, "color": "#EF4444", "status": "not_started"},
           {"name": "Launch",       "order": 5, "color": "#10B981", "status": "not_started"}
         ]'::jsonb,
         transitions = '[
           {"from": "not_started",  "to": "in_progress", "requires_role": ["manager","admin"]},
           {"from": "in_progress",  "to": "completed",   "requires_role": ["manager","admin"]},
           {"from": "completed",    "to": "in_progress",  "requires_role": ["manager","admin"]}
         ]'::jsonb,
         updated_at = NOW()
   WHERE project_type = 'web_build'
     AND is_default = TRUE
     AND organization_id IS NULL
     AND name = 'sarahdigs Website Studio';   -- 030's fingerprint
  GET DIAGNOSTICS v_restored = ROW_COUNT;
  IF v_restored > 0 THEN
    RAISE NOTICE '030 remediation: restored shared system-default web_build template to canonical content.';
  END IF;
END $$;-- ------------------------------------------------------------
-- A2 — checklist reference table, keyed by organization
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS phase_task_templates (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  phase_name      TEXT NOT NULL,
  title           TEXT NOT NULL,
  description     TEXT,
  sort_order      INTEGER NOT NULL DEFAULT 0,
  is_gate         BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_phase_task_templates_org
  ON phase_task_templates(organization_id);

-- ------------------------------------------------------------
-- A3 — tenant-aware seeding trigger
--   When a phase is created, seed its tasks ONLY from the owning
--   project's organization's checklist. A phase in org A can never
--   be seeded from org B's rows.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION seed_phase_tasks()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id     UUID;
  v_created_by UUID;
BEGIN
  SELECT organization_id, created_by
    INTO v_org_id, v_created_by
  FROM projects
  WHERE id = NEW.project_id;

  -- Defensive: no creator → cannot satisfy tasks.created_by NOT NULL.
  IF v_created_by IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO tasks (project_id, phase_id, title, description,
                     status, priority, sort_order, created_by)
  SELECT
    NEW.project_id,
    NEW.id,
    t.title,
    t.description,
    'todo',
    CASE WHEN t.is_gate THEN 1 ELSE 0 END,
    t.sort_order,
    v_created_by
  FROM phase_task_templates t
  WHERE t.phase_name      = NEW.name
    AND t.organization_id = v_org_id;   -- tenant boundary

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_seed_phase_tasks ON phases;
CREATE TRIGGER trg_seed_phase_tasks
  AFTER INSERT ON phases
  FOR EACH ROW
  EXECUTE FUNCTION seed_phase_tasks();

-- ------------------------------------------------------------
-- A4 — org-scoped RLS (mirrors 002_rls_policies.sql pattern:
--      USING (organization_id = public.org_id()))
-- ------------------------------------------------------------
ALTER TABLE phase_task_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "phase_task_templates_org_read" ON phase_task_templates;
CREATE POLICY "phase_task_templates_org_read"
  ON phase_task_templates FOR SELECT
  TO authenticated
  USING (organization_id = public.org_id());COMMIT;
