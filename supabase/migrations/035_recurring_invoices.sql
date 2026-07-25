-- ============================================================
-- 035_recurring_invoices.sql
--
-- Retainers: a schedule that issues the same invoice every period.
-- Builds on 034 (client invoicing) and keeps its rules — money in
-- cents, numbers from the atomic per-org counter, drafts invisible
-- to the client.
--
-- ANCHOR DAY IS CAPPED AT 28 — deliberate
--   A retainer anchored to the 31st has no 31st in February, and
--   naive month-addition then drifts: Jan 31 -> Feb 28 -> Mar 28,
--   silently moving the billing day forever. Capping the anchor at
--   28 means every month has the day and the date never drifts.
--   Most retainers bill on the 1st, so the cost of this is small
--   and the alternative is a class of bug that surfaces once a year
--   and is very hard to notice.
--
-- IDEMPOTENCY
--   The partial unique index on (schedule_id, period_start) is what
--   makes generation safe to run twice. A cron that fires late, or
--   twice, or is triggered manually while it is already running,
--   cannot bill the same client twice for the same period — the
--   second insert violates the index instead of succeeding.
-- ============================================================

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'invoice_cadence') THEN
    CREATE TYPE invoice_cadence AS ENUM ('monthly', 'quarterly', 'yearly');
  END IF;
END$$;

-- ------------------------------------------------------------
-- A1 — the schedule
--
-- auto_send defaults FALSE. Generating a draft is reversible;
-- sending a demand for money to a client is not, so opting into
-- that is an explicit decision per schedule.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS invoice_schedules (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  brand_id         UUID NOT NULL REFERENCES brands(id) ON DELETE RESTRICT,
  project_id       UUID REFERENCES projects(id) ON DELETE SET NULL,

  name             TEXT NOT NULL,
  cadence          invoice_cadence NOT NULL DEFAULT 'monthly',
  currency         TEXT NOT NULL DEFAULT 'USD',
  tax_rate         NUMERIC(5,2),
  notes            TEXT,

  anchor_day       INTEGER NOT NULL DEFAULT 1
                     CHECK (anchor_day BETWEEN 1 AND 28),
  next_issue_date  DATE NOT NULL,
  end_date         DATE,

  auto_send        BOOLEAN NOT NULL DEFAULT FALSE,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  last_generated_at TIMESTAMPTZ,

  created_by       UUID NOT NULL REFERENCES auth.users(id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoice_schedules_org
  ON invoice_schedules(organization_id);
CREATE INDEX IF NOT EXISTS idx_invoice_schedules_due
  ON invoice_schedules(next_issue_date) WHERE is_active;

CREATE TABLE IF NOT EXISTS invoice_schedule_line_items (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  schedule_id  UUID NOT NULL REFERENCES invoice_schedules(id) ON DELETE CASCADE,
  description  TEXT NOT NULL,
  quantity     NUMERIC(10,2) NOT NULL DEFAULT 1,
  unit_price   INTEGER NOT NULL DEFAULT 0,
  sort_order   INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_invoice_schedule_line_items_schedule
  ON invoice_schedule_line_items(schedule_id, sort_order);

-- ------------------------------------------------------------
-- A2 — link generated invoices back to their schedule
-- ------------------------------------------------------------
ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS schedule_id UUID REFERENCES invoice_schedules(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS period_start DATE,
  ADD COLUMN IF NOT EXISTS period_end DATE;

-- The double-billing guard. Partial, so ad-hoc invoices (schedule_id
-- NULL) are unaffected.
CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_schedule_period
  ON invoices(schedule_id, period_start)
  WHERE schedule_id IS NOT NULL;

DROP TRIGGER IF EXISTS set_updated_at ON invoice_schedules;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON invoice_schedules
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ------------------------------------------------------------
-- A3 — RLS
--
-- Schedules are internal: the agency's billing arrangement, not a
-- document for the customer. Clients get no policy here at all —
-- they see the invoices it produces (034), never the schedule.
-- ------------------------------------------------------------
ALTER TABLE invoice_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_schedule_line_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Org members can view invoice schedules" ON invoice_schedules;
CREATE POLICY "Org members can view invoice schedules"
  ON invoice_schedules FOR SELECT
  USING (organization_id = public.org_id());

DROP POLICY IF EXISTS "Managers+ can manage invoice schedules" ON invoice_schedules;
CREATE POLICY "Managers+ can manage invoice schedules"
  ON invoice_schedules FOR ALL
  USING (organization_id = public.org_id() AND public.has_role('manager'))
  WITH CHECK (organization_id = public.org_id() AND public.has_role('manager'));

DROP POLICY IF EXISTS "Org members can view schedule line items" ON invoice_schedule_line_items;
CREATE POLICY "Org members can view schedule line items"
  ON invoice_schedule_line_items FOR SELECT
  USING (
    schedule_id IN (SELECT id FROM invoice_schedules WHERE organization_id = public.org_id())
  );

DROP POLICY IF EXISTS "Managers+ can manage schedule line items" ON invoice_schedule_line_items;
CREATE POLICY "Managers+ can manage schedule line items"
  ON invoice_schedule_line_items FOR ALL
  USING (
    schedule_id IN (SELECT id FROM invoice_schedules WHERE organization_id = public.org_id())
    AND public.has_role('manager')
  )
  WITH CHECK (
    schedule_id IN (SELECT id FROM invoice_schedules WHERE organization_id = public.org_id())
    AND public.has_role('manager')
  );

COMMIT;
