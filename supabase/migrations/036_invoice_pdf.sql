-- ============================================================
-- 036_invoice_pdf.sql
--
-- Stores the rendered PDF and records who it was emailed to.
--
-- The PDF is generated once, when the invoice is sent, and the URL
-- kept — rather than rendered on demand. An invoice is a document of
-- record: the file the client received must stay byte-identical even
-- if the template, the agency name or the currency formatting changes
-- later. Re-rendering on demand would quietly rewrite history.
-- ============================================================

BEGIN;

ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS pdf_url TEXT,
  ADD COLUMN IF NOT EXISTS emailed_to TEXT,
  ADD COLUMN IF NOT EXISTS emailed_at TIMESTAMPTZ;

COMMENT ON COLUMN invoices.pdf_url IS
  'Rendered at send time and frozen — the exact document the client received.';

COMMIT;
