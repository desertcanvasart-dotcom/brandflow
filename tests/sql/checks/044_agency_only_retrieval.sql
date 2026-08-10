-- ============================================================
-- Checks for 044_agency_only_retrieval — match_embeddings' three
-- retrieval modes, which are the whole point of the migration:
--
--   default            org-wide (operator surfaces: Hub Ask, search)
--   filter_brand_id    that brand's knowledge PLUS agency knowledge
--   filter_agency_only ONLY brand_id IS NULL rows, regardless of
--                      filter_brand_id — the client-facing failure
--                      direction is "agency knowledge only", never
--                      "every client's material"
--
-- Self-contained inside one rolled-back transaction; prefix
-- f0440000. All chunks share one query vector (similarity 1.0), so
-- mode filtering — not the threshold — decides every result set.
-- ============================================================
BEGIN;

INSERT INTO auth.users (id, aud, role, email) VALUES
  ('f0440000-0000-4000-8000-000000000009', 'authenticated', 'authenticated', 'h44-uploader@test.local');

INSERT INTO organizations (id, name, slug) VALUES
  ('f0440000-0000-4000-8000-0000000000aa', 'H44 Org', 'h44-org'),
  ('f0440000-0000-4000-8000-0000000000bb', 'H44 Other Org', 'h44-other-org');

INSERT INTO brands (id, organization_id, name, slug) VALUES
  ('f0440000-0000-4000-8000-0000000000d1', 'f0440000-0000-4000-8000-0000000000aa', 'H44 D1', 'h44-d1'),
  ('f0440000-0000-4000-8000-0000000000d2', 'f0440000-0000-4000-8000-0000000000aa', 'H44 D2', 'h44-d2');

INSERT INTO knowledge_base_documents (id, organization_id, brand_id, title, extracted_text, uploaded_by) VALUES
  ('f0440000-0000-4000-8000-000000000001', 'f0440000-0000-4000-8000-0000000000aa',
   NULL,                                    'H44 agency doc', 'agency',
   'f0440000-0000-4000-8000-000000000009'),
  ('f0440000-0000-4000-8000-000000000002', 'f0440000-0000-4000-8000-0000000000aa',
   'f0440000-0000-4000-8000-0000000000d1', 'H44 D1 doc', 'brand one',
   'f0440000-0000-4000-8000-000000000009'),
  ('f0440000-0000-4000-8000-000000000003', 'f0440000-0000-4000-8000-0000000000aa',
   'f0440000-0000-4000-8000-0000000000d2', 'H44 D2 doc', 'brand two',
   'f0440000-0000-4000-8000-000000000009');

-- brand_id comes from the 032/045 trigger, which also proves the
-- resolver assigns the right scope to each chunk.
INSERT INTO embeddings (organization_id, source_type, source_id, chunk_text, embedding) VALUES
  ('f0440000-0000-4000-8000-0000000000aa', 'document',
   'f0440000-0000-4000-8000-000000000001', 'h44 agency chunk',
   ('[1' || repeat(',0', 1535) || ']')::vector),
  ('f0440000-0000-4000-8000-0000000000aa', 'document',
   'f0440000-0000-4000-8000-000000000002', 'h44 d1 chunk',
   ('[1' || repeat(',0', 1535) || ']')::vector),
  ('f0440000-0000-4000-8000-0000000000aa', 'document',
   'f0440000-0000-4000-8000-000000000003', 'h44 d2 chunk',
   ('[1' || repeat(',0', 1535) || ']')::vector);

DO $$
DECLARE
  q vector := ('[1' || repeat(',0', 1535) || ']')::vector;
  n int;
BEGIN
  -- Trigger sanity: the three chunks landed with the right scopes.
  SELECT count(*) INTO n FROM embeddings
   WHERE organization_id = 'f0440000-0000-4000-8000-0000000000aa' AND brand_id IS NULL;
  IF n <> 1 THEN RAISE EXCEPTION '044: expected 1 agency-scope chunk, found %', n; END IF;

  -- Mode 1, default: org-wide, all three chunks.
  SELECT count(*) INTO n FROM match_embeddings(q, 'f0440000-0000-4000-8000-0000000000aa');
  IF n <> 3 THEN RAISE EXCEPTION '044: default mode returned %, expected 3 (org-wide)', n; END IF;

  -- Mode 2, brand filter: D1's chunk + the agency chunk, never D2's.
  SELECT count(*) INTO n FROM match_embeddings(
    q, 'f0440000-0000-4000-8000-0000000000aa',
    filter_brand_id := 'f0440000-0000-4000-8000-0000000000d1');
  IF n <> 2 THEN RAISE EXCEPTION '044: brand mode returned %, expected 2 (brand + agency)', n; END IF;

  IF EXISTS (SELECT 1 FROM match_embeddings(
      q, 'f0440000-0000-4000-8000-0000000000aa',
      filter_brand_id := 'f0440000-0000-4000-8000-0000000000d1') m
    WHERE m.chunk_text = 'h44 d2 chunk') THEN
    RAISE EXCEPTION '044: brand D1 retrieval surfaced brand D2 material — cross-brand leak';
  END IF;

  -- Mode 3, agency-only: ONE row, even with a brand filter supplied.
  -- This override is the fix 044 exists for.
  SELECT count(*) INTO n FROM match_embeddings(
    q, 'f0440000-0000-4000-8000-0000000000aa',
    filter_brand_id   := 'f0440000-0000-4000-8000-0000000000d1',
    filter_agency_only := TRUE);
  IF n <> 1 THEN RAISE EXCEPTION '044: agency-only mode returned %, expected 1', n; END IF;
  IF NOT EXISTS (SELECT 1 FROM match_embeddings(
      q, 'f0440000-0000-4000-8000-0000000000aa', filter_agency_only := TRUE) m
    WHERE m.chunk_text = 'h44 agency chunk') THEN
    RAISE EXCEPTION '044: agency-only mode did not return the agency chunk';
  END IF;

  -- Org scoping: another org retrieves none of this.
  SELECT count(*) INTO n FROM match_embeddings(q, 'f0440000-0000-4000-8000-0000000000bb');
  IF n <> 0 THEN RAISE EXCEPTION '044: cross-org retrieval returned % rows', n; END IF;
END $$;

ROLLBACK;
