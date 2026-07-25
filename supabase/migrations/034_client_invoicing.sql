-- ============================================================
-- 034_client_invoicing.sql
--
-- Lets an agency invoice its OWN clients.
--
-- NOT to be confused with the existing billing tables. `subscriptions`
-- and the Stripe integration (010) model the agency paying US for
-- Agency Beats. This models the agency billing its clients — a
-- different direction, different parties, different money.
--
-- SCOPE — record and present, do not collect
--   An invoice here is a record, a presentation and an audit trail.
--   No money moves through the platform: no Stripe Connect, no payout
--   accounts, no KYC. "Paid" is a human marking it paid after the
--   client settles however they already settle. Collecting payment
--   would change what this product is legally, and can be layered on
--   later without changing this model.
--
-- MONEY IS STORED IN MINOR UNITS
--   All amounts are INTEGER cents, matching PLAN_CONFIGS in
--   lib/constants.ts (basePrice: 4900). Never floats — 0.1 + 0.2 is
--   not 0.3, and invoices are the last place to discover that.
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- A1 — status
-- ------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'invoice_status') THEN
    CREATE TYPE invoice_status AS ENUM ('draft', 'sent', 'paid', 'void');
  END IF;
END$$;

-- ------------------------------------------------------------
-- A2 — per-org invoice numbering
--
-- A counter table rather than max(number)+1: the UPSERT ... RETURNING
-- below is atomic, so two invoices created at the same instant cannot
-- take the same number. Gaps and duplicates in an invoice sequence are
-- an accounting problem, not a cosmetic one.
--
-- Numbering is continuous rather than reset per year, so a reference
-- never has to be qualified by the year to be unique.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS invoice_counters (
  organization_id UUID PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  last_number     INTEGER NOT NULL DEFAULT 0
);

CREATE OR REPLACE FUNCTION next_invoice_number(p_org UUID)
RETURNS INTEGER
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO invoice_counters (organization_id, last_number)
  VALUES (p_org, 1)
  ON CONFLICT (organization_id)
  DO UPDATE SET last_number = invoice_counters.last_number + 1
  RETURNING last_number;
$$;

-- ------------------------------------------------------------
-- A3 — invoices
--
-- `reference` is stored, not derived, so changing the display format
-- later cannot retroactively renumber invoices already issued.
--
-- brand_id is the customer. project_id is optional context — a retainer
-- may span projects, and a client may be billed outside any project.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS invoices (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  brand_id        UUID NOT NULL REFERENCES brands(id) ON DELETE RESTRICT,
  project_id      UUID REFERENCES projects(id) ON DELETE SET NULL,

  number          INTEGER NOT NULL,
  reference       TEXT NOT NULL,

  status          invoice_status NOT NULL DEFAULT 'draft',
  currency        TEXT NOT NULL DEFAULT 'USD',

  issue_date      DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date        DATE,

  -- Cents. subtotal = sum of line items; tax_amount derived from
  -- tax_rate at issue time and then frozen, because a later change to
  -- the rate must not alter an invoice already sent.
  subtotal        INTEGER NOT NULL DEFAULT 0,
  tax_rate        NUMERIC(5,2),
  tax_amount      INTEGER NOT NULL DEFAULT 0,
  total           INTEGER NOT NULL DEFAULT 0,

  notes           TEXT,
  created_by      UUID NOT NULL REFERENCES auth.users(id),
  sent_at         TIMESTAMPTZ,
  paid_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT invoices_reference_unique_per_org UNIQUE (organization_id, reference),
  CONSTRAINT invoices_number_unique_per_org UNIQUE (organization_id, number)
);

CREATE INDEX IF NOT EXISTS idx_invoices_org ON invoices(organization_id);
CREATE INDEX IF NOT EXISTS idx_invoices_brand ON invoices(brand_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(organization_id, status);

-- ------------------------------------------------------------
-- A4 — line items
--
-- unit_price in cents; quantity NUMERIC so hours can be fractional
-- (2.5 hours at an hourly rate). amount is stored rather than computed
-- so rounding is decided once, at write time, and never drifts.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS invoice_line_items (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id   UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  description  TEXT NOT NULL,
  quantity     NUMERIC(10,2) NOT NULL DEFAULT 1,
  unit_price   INTEGER NOT NULL DEFAULT 0,
  amount       INTEGER NOT NULL DEFAULT 0,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoice_line_items_invoice
  ON invoice_line_items(invoice_id, sort_order);

-- ------------------------------------------------------------
-- A5 — updated_at
-- ------------------------------------------------------------
DROP TRIGGER IF EXISTS set_updated_at ON invoices;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ------------------------------------------------------------
-- A6 — RLS
--
-- Agency side mirrors the existing org patterns. Client side mirrors
-- the brand-access pattern used by tasks, comments and deliverables,
-- with one addition that matters: clients never see drafts. An invoice
-- becomes visible to the customer only once it has been sent.
-- ------------------------------------------------------------
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_line_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_counters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Org members can view invoices" ON invoices;
CREATE POLICY "Org members can view invoices"
  ON invoices FOR SELECT
  USING (organization_id = public.org_id());

DROP POLICY IF EXISTS "Managers+ can manage invoices" ON invoices;
CREATE POLICY "Managers+ can manage invoices"
  ON invoices FOR ALL
  USING (organization_id = public.org_id() AND public.has_role('manager'))
  WITH CHECK (organization_id = public.org_id() AND public.has_role('manager'));

DROP POLICY IF EXISTS "Clients can view sent invoices for their brands" ON invoices;
CREATE POLICY "Clients can view sent invoices for their brands"
  ON invoices FOR SELECT
  USING (
    status <> 'draft'
    AND brand_id IN (SELECT public.client_brand_ids())
  );

DROP POLICY IF EXISTS "Org members can view invoice line items" ON invoice_line_items;
CREATE POLICY "Org members can view invoice line items"
  ON invoice_line_items FOR SELECT
  USING (
    invoice_id IN (SELECT id FROM invoices WHERE organization_id = public.org_id())
  );

DROP POLICY IF EXISTS "Managers+ can manage invoice line items" ON invoice_line_items;
CREATE POLICY "Managers+ can manage invoice line items"
  ON invoice_line_items FOR ALL
  USING (
    invoice_id IN (SELECT id FROM invoices WHERE organization_id = public.org_id())
    AND public.has_role('manager')
  )
  WITH CHECK (
    invoice_id IN (SELECT id FROM invoices WHERE organization_id = public.org_id())
    AND public.has_role('manager')
  );

DROP POLICY IF EXISTS "Clients can view line items of their sent invoices" ON invoice_line_items;
CREATE POLICY "Clients can view line items of their sent invoices"
  ON invoice_line_items FOR SELECT
  USING (
    invoice_id IN (
      SELECT id FROM invoices
      WHERE status <> 'draft'
        AND brand_id IN (SELECT public.client_brand_ids())
    )
  );

-- Counters are written only through next_invoice_number(), which is
-- SECURITY DEFINER. No direct access is granted to anyone.
DROP POLICY IF EXISTS "Org members can view own invoice counter" ON invoice_counters;
CREATE POLICY "Org members can view own invoice counter"
  ON invoice_counters FOR SELECT
  USING (organization_id = public.org_id());

COMMIT;
